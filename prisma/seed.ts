import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clean existing data
  await prisma.salesChallanItem.deleteMany();
  await prisma.salesChallan.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.product.deleteMany();
  await prisma.followUpNote.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();

  // Create Users
  const defaultPasswordHash = await bcrypt.hash('admin123', 10);
  const salesPasswordHash = await bcrypt.hash('sales123', 10);
  const warehousePasswordHash = await bcrypt.hash('warehouse123', 10);
  const accountsPasswordHash = await bcrypt.hash('accounts123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'System Admin',
      email: 'admin@erp.com',
      password: defaultPasswordHash,
      role: 'ADMIN',
    },
  });

  const salesUser = await prisma.user.create({
    data: {
      name: 'Sarah Jenkins (Sales Executive)',
      email: 'sales@erp.com',
      password: salesPasswordHash,
      role: 'SALES',
    },
  });

  const warehouseUser = await prisma.user.create({
    data: {
      name: 'Mike Vance (Warehouse Manager)',
      email: 'warehouse@erp.com',
      password: warehousePasswordHash,
      role: 'WAREHOUSE',
    },
  });

  const accountsUser = await prisma.user.create({
    data: {
      name: 'David Miller (Lead Accountant)',
      email: 'accounts@erp.com',
      password: accountsPasswordHash,
      role: 'ACCOUNTS',
    },
  });

  console.log('✅ Users seeded successfully.');

  // Create Customers
  const customer1 = await prisma.customer.create({
    data: {
      name: 'Apex Retail Store',
      mobile: '+1 555-0192',
      email: 'contact@apexretail.com',
      businessName: 'Apex Retail Corp',
      gstNumber: '29ABCDE1234F1Z5',
      customerType: 'Retail',
      address: '742 Evergreen Terrace, Sector 4, Metro City',
      status: 'Active',
      followUpDate: '2026-07-28',
      notes: 'Key retail buyer for monthly hardware supplies. Prefers net 30 payment.',
      createdById: salesUser.id,
    },
  });

  const customer2 = await prisma.customer.create({
    data: {
      name: 'Globex Distribution Ltd',
      mobile: '+1 555-0188',
      email: 'procurement@globexdist.com',
      businessName: 'Globex Logistics & Wholesale',
      gstNumber: '27GHIJK5678L1Z9',
      customerType: 'Wholesale',
      address: 'Building 14, Industrial Zone East, Port Hub',
      status: 'Active',
      followUpDate: '2026-07-25',
      notes: 'High-volume wholesale distributor. Negotiating bulk pricing on wiring rolls.',
      createdById: salesUser.id,
    },
  });

  const customer3 = await prisma.customer.create({
    data: {
      name: 'Vantage Hardware & Building',
      mobile: '+1 555-0144',
      email: 'orders@vantagebuild.com',
      businessName: 'Vantage Construction Supplies',
      gstNumber: '36MNOPQ9012R1Z3',
      customerType: 'Distributor',
      address: '99 Boulevard Plaza, Tech City',
      status: 'Lead',
      followUpDate: '2026-07-24',
      notes: 'New prospective client interested in industrial power tools.',
      createdById: salesUser.id,
    },
  });

  // Follow-up notes for customer 1
  await prisma.followUpNote.create({
    data: {
      customerId: customer1.id,
      note: 'Called purchasing officer. Confirmed upcoming quarterly order requirement.',
      createdById: salesUser.id,
      createdByName: salesUser.name,
    },
  });

  await prisma.followUpNote.create({
    data: {
      customerId: customer1.id,
      note: 'Sent updated catalog and wholesale price tier sheet.',
      createdById: salesUser.id,
      createdByName: salesUser.name,
    },
  });

  console.log('✅ Customers and follow-ups seeded successfully.');

  // Create Products
  // Create a larger catalog of products (10-15) with heavier stock
  const productsData: [string, string, string, number, number, number, string][] = [
    ['PRD-TOOL-001', 'Power Drill 850W', 'Power Tools', 145.0, 500, 10, 'Warehouse A - Bay 12'],
    ['PRD-MAT-002', 'Cement Bag 50kg', 'Building Materials', 16.5, 1000, 50, 'Yard B - Bay 04'],
    ['PRD-ELEC-003', 'Copper Cable 100m', 'Electrical Supplies', 89.99, 600, 15, 'Warehouse C - Shelf 02'],
    ['PRD-SAFE-004', 'Construction Helmet', 'Safety Equipment', 22.0, 800, 12, 'Rack D - Box 01'],
    ['PRD-PIPE-005', 'Steel Pipe 3m', 'Plumbing & Steel', 54.0, 700, 20, 'Yard A - Rack 01'],
    ['PRD-FAST-006', 'Anchor Bolt M12', 'Fixings', 0.5, 5000, 200, 'Bin E - Tray 03'],
    ['PRD-PNT-007', 'White Paint 20L', 'Paints', 75.0, 300, 30, 'Rack F - Shelf 02'],
    ['PRD-LUM-008', 'Timber Plank 2m', 'Lumber', 12.0, 1200, 50, 'Yard C - Stack 01'],
    ['PRD-WELD-009', 'Welding Rod 5kg', 'Welding', 40.0, 400, 25, 'Warehouse B - Bin 05'],
    ['PRD-TOOL-010', 'Impact Wrench', 'Power Tools', 210.0, 450, 15, 'Warehouse A - Bay 15'],
    ['PRD-ELEC-011', 'LED Floodlight 100W', 'Electrical Supplies', 55.0, 900, 30, 'Rack G - Shelf 01'],
    ['PRD-SAFE-012', 'Safety Gloves (Box)', 'Safety Equipment', 18.0, 1500, 50, 'Rack D - Box 05'],
    ['PRD-FIT-013', 'PVC Elbow 3/4in', 'Plumbing & Steel', 1.25, 3000, 200, 'Bin H - Tray 02'],
    ['PRD-TOOL-014', 'Angle Grinder 9"', 'Power Tools', 95.0, 650, 20, 'Warehouse A - Bay 09'],
    ['PRD-ELEC-015', 'Circuit Breaker 63A', 'Electrical Supplies', 25.0, 1100, 40, 'Rack I - Box 03'],
  ];

  const createdProducts: any[] = [];
  for (const p of productsData) {
    const prod = await prisma.product.create({
      data: {
        sku: p[0],
        name: p[1],
        category: p[2],
        unitPrice: p[3] as number,
        currentStock: p[4] as number,
        minStockAlert: p[5] as number,
        location: p[6],
      },
    });
    createdProducts.push(prod);
  }

  const [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15] = createdProducts;

  console.log('✅ Products seeded successfully.');

  // Stock movements for initial setup
  const products = [p1, p2, p3, p4, p5];
  for (const p of products) {
    await prisma.stockMovement.create({
      data: {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantityChanged: p.currentStock + 5, // initial intake
        movementType: 'IN',
        reason: 'Initial Inventory Intake & Audit',
        createdById: warehouseUser.id,
        createdByName: warehouseUser.name,
      },
    });
  }

  // Create sample Sales Challans
  // Challan 1: Confirmed
  const challan1 = await prisma.salesChallan.create({
    data: {
      challanNumber: 'CHAL-2026-0001',
      customerId: customer1.id,
      customerNameSnapshot: customer1.name,
      customerMobileSnapshot: customer1.mobile,
      customerAddressSnapshot: customer1.address,
      totalQuantity: 7,
      totalAmount: 145.00 * 2 + 16.50 * 5,
      status: 'CONFIRMED',
      createdById: salesUser.id,
      createdByName: salesUser.name,
      confirmedAt: new Date(),
      items: {
        create: [
          {
            productId: p1.id,
            productNameSnapshot: p1.name,
            skuSnapshot: p1.sku,
            unitPriceSnapshot: p1.unitPrice,
            quantity: 2,
            totalPrice: p1.unitPrice * 2,
          },
          {
            productId: p2.id,
            productNameSnapshot: p2.name,
            skuSnapshot: p2.sku,
            unitPriceSnapshot: p2.unitPrice,
            quantity: 5,
            totalPrice: p2.unitPrice * 5,
          },
        ],
      },
    },
  });

  // Record stock movement for Confirmed challan items
  await prisma.stockMovement.create({
    data: {
      productId: p1.id,
      productName: p1.name,
      sku: p1.sku,
      quantityChanged: 2,
      movementType: 'OUT',
      reason: `Sales Challan ${challan1.challanNumber}`,
      createdById: salesUser.id,
      createdByName: salesUser.name,
    },
  });

  await prisma.stockMovement.create({
    data: {
      productId: p2.id,
      productName: p2.name,
      sku: p2.sku,
      quantityChanged: 5,
      movementType: 'OUT',
      reason: `Sales Challan ${challan1.challanNumber}`,
      createdById: salesUser.id,
      createdByName: salesUser.name,
    },
  });

  // Challan 2: Draft
  await prisma.salesChallan.create({
    data: {
      challanNumber: 'CHAL-2026-0002',
      customerId: customer2.id,
      customerNameSnapshot: customer2.name,
      customerMobileSnapshot: customer2.mobile,
      customerAddressSnapshot: customer2.address,
      totalQuantity: 4,
      totalAmount: 89.99 * 4,
      status: 'DRAFT',
      createdById: salesUser.id,
      createdByName: salesUser.name,
      items: {
        create: [
          {
            productId: p3.id,
            productNameSnapshot: p3.name,
            skuSnapshot: p3.sku,
            unitPriceSnapshot: p3.unitPrice,
            quantity: 4,
            totalPrice: p3.unitPrice * 4,
          },
        ],
      },
    },
  });

  console.log('✅ Sales Challans seeded successfully.');
  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
