import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getCustomers = async (req: Request, res: Response) => {
  try {
    const { search, status, customerType } = req.query;

    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (customerType && customerType !== 'ALL') {
      where.customerType = String(customerType);
    }

    if (search) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q } },
        { email: { contains: q } },
        { mobile: { contains: q } },
        { businessName: { contains: q } },
        { gstNumber: { contains: q } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      include: {
        followUps: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, data: customers });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const getCustomerById = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        followUps: {
          orderBy: { createdAt: 'desc' },
        },
        challans: {
          orderBy: { createdAt: 'desc' },
          include: {
            items: true,
          },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found.' });
    }

    return res.json({ success: true, data: customer });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const createCustomer = async (req: Request, res: Response) => {
  try {
    const { name, mobile, email, businessName, gstNumber, customerType, address, status, followUpDate, notes } = req.body;

    if (!name || !mobile || !email || !businessName || !customerType || !address) {
      return res.status(400).json({
        success: false,
        error: 'Missing required customer fields (name, mobile, email, businessName, customerType, address).',
      });
    }

    const customer = await prisma.customer.create({
      data: {
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim().toLowerCase(),
        businessName: businessName.trim(),
        gstNumber: gstNumber ? gstNumber.trim() : null,
        customerType: customerType.trim(),
        address: address.trim(),
        status: status || 'LEAD',
        followUpDate: followUpDate || null,
        notes: notes || null,
        createdById: req.user!.id,
      },
    });

    if (notes) {
      await prisma.followUpNote.create({
        data: {
          customerId: customer.id,
          note: `Initial Note: ${notes}`,
          createdById: req.user!.id,
          createdByName: req.user!.name,
        },
      });
    }

    return res.status(201).json({ success: true, data: customer });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const updateCustomer = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { name, mobile, email, businessName, gstNumber, customerType, address, status, followUpDate, notes } = req.body;

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Customer not found.' });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(mobile && { mobile: mobile.trim() }),
        ...(email && { email: email.trim().toLowerCase() }),
        ...(businessName && { businessName: businessName.trim() }),
        ...(gstNumber !== undefined && { gstNumber: gstNumber ? gstNumber.trim() : null }),
        ...(customerType && { customerType: customerType.trim() }),
        ...(address && { address: address.trim() }),
        ...(status && { status: status.trim() }),
        ...(followUpDate !== undefined && { followUpDate: followUpDate || null }),
        ...(notes !== undefined && { notes: notes || null }),
      },
    });

    return res.json({ success: true, data: customer });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const addFollowUpNote = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { note, followUpDate } = req.body;

    if (!note) {
      return res.status(400).json({ success: false, error: 'Note content is required.' });
    }

    const customer = await prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found.' });
    }

    const followUp = await prisma.followUpNote.create({
      data: {
        customerId: id,
        note: note.trim(),
        createdById: req.user!.id,
        createdByName: req.user!.name,
      },
    });

    if (followUpDate !== undefined) {
      await prisma.customer.update({
        where: { id },
        data: { followUpDate: followUpDate || null },
      });
    }

    return res.status(201).json({ success: true, data: followUp });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
