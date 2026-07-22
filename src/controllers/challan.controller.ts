import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { generatePdfStream } from '../utils/pdf';

const prisma = new PrismaClient();

export const getChallans = async (req: Request, res: Response) => {
  try {
    const { search, status } = req.query;

    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (search) {
      const q = String(search).trim();
      where.OR = [
        { challanNumber: { contains: q } },
        { customerNameSnapshot: { contains: q } },
        { createdByName: { contains: q } },
      ];
    }

    const challans = await prisma.salesChallan.findMany({
      where,
      include: {
        customer: {
          select: { id: true, name: true, businessName: true, email: true, mobile: true },
        },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, data: challans });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const getChallanById = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
      },
    });

    if (!challan) {
      return res.status(404).json({ success: false, error: 'Sales Challan not found.' });
    }

    return res.json({ success: true, data: challan });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const createChallan = async (req: Request, res: Response) => {
  try {
    const { customerId, items, status } = req.body;
    // items is array of { productId, quantity }

    if (!customerId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Customer ID and at least one item are required to create a sales challan.',
      });
    }

    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found.' });
    }

    const requestedStatus = status === 'CONFIRMED' ? 'CONFIRMED' : 'DRAFT';

    // Fetch product details for all requested products
    const productIds = items.map((i: any) => i.productId);
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // Validate products & check stock if status is CONFIRMED
    const challanItemsData: Array<{
      productId: string;
      productNameSnapshot: string;
      skuSnapshot: string;
      unitPriceSnapshot: number;
      quantity: number;
      totalPrice: number;
    }> = [];

    let totalQuantity = 0;
    let totalAmount = 0;

    for (const item of items) {
      const p = productMap.get(item.productId);
      if (!p) {
        return res.status(400).json({ success: false, error: `Product ID '${item.productId}' not found.` });
      }

      const qty = parseInt(item.quantity, 10);
      if (isNaN(qty) || qty <= 0) {
        return res.status(400).json({ success: false, error: `Invalid quantity for product '${p.name}'.` });
      }

      if (requestedStatus === 'CONFIRMED' && p.currentStock < qty) {
        return res.status(400).json({
          success: false,
          error: `Insufficient stock for product '${p.name}' (SKU: ${p.sku}). Available stock: ${p.currentStock}, requested: ${qty}. Stock cannot go negative.`,
        });
      }

      const itemTotal = p.unitPrice * qty;
      totalQuantity += qty;
      totalAmount += itemTotal;

      challanItemsData.push({
        productId: p.id,
        productNameSnapshot: p.name,
        skuSnapshot: p.sku,
        unitPriceSnapshot: p.unitPrice,
        quantity: qty,
        totalPrice: itemTotal,
      });
    }

    // Auto-generate Challan Number (e.g. CHAL-2026-0005)
    const count = await prisma.salesChallan.count();
    const year = new Date().getFullYear();
    const challanNumber = `CHAL-${year}-${(count + 1).toString().padStart(4, '0')}`;

    // Database transaction for atomic operations
    const challan = await prisma.$transaction(async (tx) => {
      // 1. Create Sales Challan
      const newChallan = await tx.salesChallan.create({
        data: {
          challanNumber,
          customerId: customer.id,
          customerNameSnapshot: customer.name,
          customerMobileSnapshot: customer.mobile,
          customerAddressSnapshot: customer.address,
          totalQuantity,
          totalAmount,
          status: requestedStatus,
          createdById: req.user!.id,
          createdByName: req.user!.name,
          confirmedAt: requestedStatus === 'CONFIRMED' ? new Date() : null,
          items: {
            create: challanItemsData,
          },
        },
        include: {
          items: true,
        },
      });

      // 2. If CONFIRMED, reduce stock and record movements OUT
      if (requestedStatus === 'CONFIRMED') {
        for (const item of challanItemsData) {
          const product = productMap.get(item.productId)!;
          const updatedStock = product.currentStock - item.quantity;

          await tx.product.update({
            where: { id: item.productId },
            data: { currentStock: updatedStock },
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              productName: item.productNameSnapshot,
              sku: item.skuSnapshot,
              quantityChanged: item.quantity,
              movementType: 'OUT',
              reason: `Sales Challan ${newChallan.challanNumber}`,
              createdById: req.user!.id,
              createdByName: req.user!.name,
            },
          });
        }
      }

      return newChallan;
    });

    return res.status(201).json({ success: true, data: challan });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const updateChallanStatus = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    if (!status || !['CONFIRMED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ success: false, error: "Status must be 'CONFIRMED' or 'CANCELLED'." });
    }

    const existingChallan = await prisma.salesChallan.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!existingChallan) {
      return res.status(404).json({ success: false, error: 'Sales Challan not found.' });
    }

    if (existingChallan.status === 'CONFIRMED') {
      return res.status(400).json({ success: false, error: 'Confirmed challans cannot be altered.' });
    }

    if (existingChallan.status === 'CANCELLED') {
      return res.status(400).json({ success: false, error: 'Cancelled challans cannot be altered.' });
    }

    if (status === 'CONFIRMED') {
      // Validate stock for all items
      const productIds = existingChallan.items.map((i: any) => i.productId);
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      for (const item of existingChallan.items) {
        const product = productMap.get(item.productId);
        if (!product) {
          return res.status(400).json({ success: false, error: `Product '${item.productNameSnapshot}' not found.` });
        }
        if (product.currentStock < item.quantity) {
          return res.status(400).json({
            success: false,
            error: `Cannot confirm challan: Insufficient stock for product '${product.name}' (SKU: ${product.sku}). Current stock: ${product.currentStock}, required: ${item.quantity}.`,
          });
        }
      }

      // Process confirmation atomically
      const updatedChallan = await prisma.$transaction(async (tx) => {
        const confirmed = await tx.salesChallan.update({
          where: { id },
          data: {
            status: 'CONFIRMED',
            confirmedAt: new Date(),
          },
          include: { items: true },
        });

        for (const item of existingChallan.items) {
          const product = productMap.get(item.productId)!;
          const newStock = product.currentStock - item.quantity;

          await tx.product.update({
            where: { id: item.productId },
            data: { currentStock: newStock },
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              productName: item.productNameSnapshot,
              sku: item.skuSnapshot,
              quantityChanged: item.quantity,
              movementType: 'OUT',
              reason: `Sales Challan ${confirmed.challanNumber}`,
              createdById: req.user!.id,
              createdByName: req.user!.name,
            },
          });
        }

        return confirmed;
      });

      return res.json({ success: true, data: updatedChallan });
    } else {
      // CANCELLED
      const cancelledChallan = await prisma.salesChallan.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: { items: true },
      });
      return res.json({ success: true, data: cancelledChallan });
    }
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const downloadChallanPdf = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;

    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
      },
    });

    if (!challan) {
      return res.status(404).json({ success: false, error: 'Sales Challan not found.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Challan_${challan.challanNumber}.pdf`);

    generatePdfStream(challan, res);
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
