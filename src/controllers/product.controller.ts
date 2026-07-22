import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getProducts = async (req: Request, res: Response) => {
  try {
    const { search, category, lowStockOnly } = req.query;

    const where: any = {};

    if (category && category !== 'ALL') {
      where.category = String(category);
    }

    if (search) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q } },
        { sku: { contains: q } },
        { category: { contains: q } },
        { location: { contains: q } },
      ];
    }

    let products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    if (lowStockOnly === 'true') {
      products = products.filter((p) => p.currentStock <= p.minStockAlert);
    }

    return res.json({ success: true, data: products });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found.' });
    }

    return res.json({ success: true, data: product });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const { sku, name, category, unitPrice, currentStock, minStockAlert, location } = req.body;

    if (!sku || !name || !category || unitPrice === undefined || currentStock === undefined || minStockAlert === undefined || !location) {
      return res.status(400).json({
        success: false,
        error: 'Missing required product fields (sku, name, category, unitPrice, currentStock, minStockAlert, location).',
      });
    }

    // Check SKU uniqueness
    const existingSku = await prisma.product.findUnique({ where: { sku: sku.trim().toUpperCase() } });
    if (existingSku) {
      return res.status(400).json({ success: false, error: `Product SKU '${sku}' already exists.` });
    }

    const price = parseFloat(unitPrice);
    const stock = parseInt(currentStock, 10);
    const minAlert = parseInt(minStockAlert, 10);

    if (isNaN(price) || price < 0 || isNaN(stock) || stock < 0 || isNaN(minAlert) || minAlert < 0) {
      return res.status(400).json({ success: false, error: 'Price, stock, and alert thresholds must be valid non-negative numbers.' });
    }

    const product = await prisma.product.create({
      data: {
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        category: category.trim(),
        unitPrice: price,
        currentStock: stock,
        minStockAlert: minAlert,
        location: location.trim(),
      },
    });

    // Record initial stock movement log if stock > 0
    if (stock > 0) {
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          quantityChanged: stock,
          movementType: 'IN',
          reason: 'Initial Product Creation Intake',
          createdById: req.user!.id,
          createdByName: req.user!.name,
        },
      });
    }

    return res.status(201).json({ success: true, data: product });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const updateProduct = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { name, category, unitPrice, minStockAlert, location } = req.body;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Product not found.' });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (category) updateData.category = category.trim();
    if (location) updateData.location = location.trim();
    if (unitPrice !== undefined) updateData.unitPrice = parseFloat(unitPrice);
    if (minStockAlert !== undefined) updateData.minStockAlert = parseInt(minStockAlert, 10);

    const product = await prisma.product.update({
      where: { id },
      data: updateData,
    });

    return res.json({ success: true, data: product });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const adjustStock = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { quantityChanged, movementType, reason } = req.body;

    if (!quantityChanged || !movementType || !reason) {
      return res.status(400).json({ success: false, error: 'quantityChanged, movementType (IN/OUT), and reason are required.' });
    }

    const qty = parseInt(quantityChanged, 10);
    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({ success: false, error: 'Quantity changed must be a positive integer.' });
    }

    const type = movementType.toUpperCase();
    if (type !== 'IN' && type !== 'OUT') {
      return res.status(400).json({ success: false, error: "movementType must be either 'IN' or 'OUT'." });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found.' });
    }

    let newStock = product.currentStock;
    if (type === 'IN') {
      newStock += qty;
    } else {
      if (product.currentStock < qty) {
        return res.status(400).json({
          success: false,
          error: `Insufficient stock for '${product.name}'. Available: ${product.currentStock}, Requested reduction: ${qty}.`,
        });
      }
      newStock -= qty;
    }

    const [updatedProduct, movement] = await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { currentStock: newStock },
      }),
      prisma.stockMovement.create({
        data: {
          productId: id,
          productName: product.name,
          sku: product.sku,
          quantityChanged: qty,
          movementType: type,
          reason: reason.trim(),
          createdById: req.user!.id,
          createdByName: req.user!.name,
        },
      }),
    ]);

    return res.json({
      success: true,
      data: {
        product: updatedProduct,
        movement,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const getStockMovements = async (req: Request, res: Response) => {
  try {
    const { productId, movementType } = req.query;
    const where: any = {};

    if (productId) where.productId = String(productId);
    if (movementType && movementType !== 'ALL') where.movementType = String(movementType);

    const movements = await prisma.stockMovement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return res.json({ success: true, data: movements });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
