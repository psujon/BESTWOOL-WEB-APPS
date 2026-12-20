const { prisma } = require('../db');

// Create Order Increase Request (Status: Pending)
exports.createOrderIncreaseRequest = async (req, res) => {
  const { buyer_order_id, increase_quantity } = req.body;
  if (!buyer_order_id || !increase_quantity || parseInt(increase_quantity) <= 0) {
    return res.status(400).json({ message: 'Buyer order ID and valid increase quantity are required' });
  }

  try {
    const request = await prisma.orderIncreaseRequest.create({
      data: {
        buyer_order_id: parseInt(buyer_order_id),
        increase_quantity: parseInt(increase_quantity),
        status: 'Pending',
        requested_by: req.user?.id || null
      }
    });

    res.json({ message: 'অর্ডার বৃদ্ধিকরণের আবেদন সফলভাবে জমা দেওয়া হয়েছে (পেন্ডিং)', request });
  } catch (err) {
    console.error('Error creating order increase request:', err);
    res.status(500).json({ message: err.message });
  }
};

// Create Re-Winding Request (Status: Pending)
exports.createRewindingRequest = async (req, res) => {
  const { buyer_order_id, rewinding_quantity, is_confirmed } = req.body;
  if (!buyer_order_id || !rewinding_quantity || parseInt(rewinding_quantity) <= 0) {
    return res.status(400).json({ message: 'Buyer order ID and valid re-winding quantity are required' });
  }

  try {
    const request = await prisma.rewindingRequest.create({
      data: {
        buyer_order_id: parseInt(buyer_order_id),
        rewinding_quantity: parseInt(rewinding_quantity),
        is_confirmed: is_confirmed !== undefined ? !!is_confirmed : true,
        status: 'Pending',
        requested_by: req.user?.id || null
      }
    });

    res.json({ message: 'রি-ওয়াইন্ডিং আবেদন সফলভাবে জমা দেওয়া হয়েছে (পেন্ডিং)', request });
  } catch (err) {
    console.error('Error creating rewinding request:', err);
    res.status(500).json({ message: err.message });
  }
};

// Get Pending Order Increase Requests for Admin
exports.getPendingOrderIncreases = async (req, res) => {
  try {
    const requests = await prisma.orderIncreaseRequest.findMany({
      where: { status: 'Pending' },
      orderBy: { id: 'desc' },
      include: {
        buyerOrder: {
          include: {
            section: { select: { name: true } },
            buyer: { select: { name: true } },
            style: { select: { style_no: true } },
            process: { select: { process_name: true } },
            color: { select: { color_name: true } }
          }
        }
      }
    });

    res.json(requests);
  } catch (err) {
    console.error('Error fetching pending order increases:', err);
    res.status(500).json({ message: err.message });
  }
};

// Get Pending Re-Winding Requests for Admin
exports.getPendingRewindings = async (req, res) => {
  try {
    const requests = await prisma.rewindingRequest.findMany({
      where: { status: 'Pending' },
      orderBy: { id: 'desc' },
      include: {
        buyerOrder: {
          include: {
            section: { select: { name: true } },
            buyer: { select: { name: true } },
            style: { select: { style_no: true } },
            process: { select: { process_name: true } },
            color: { select: { color_name: true } }
          }
        }
      }
    });

    res.json(requests);
  } catch (err) {
    console.error('Error fetching pending rewindings:', err);
    res.status(500).json({ message: err.message });
  }
};

// Admin Approve Order Increase Request
exports.approveOrderIncrease = async (req, res) => {
  const { id } = req.params;
  try {
    const reqItem = await prisma.orderIncreaseRequest.findUnique({
      where: { id: parseInt(id) }
    });

    if (!reqItem) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (reqItem.status !== 'Pending') {
      return res.status(400).json({ message: `Request is already ${reqItem.status}` });
    }

    // Transactionally update status & add quantity to buyer_orders
    await prisma.$transaction([
      prisma.orderIncreaseRequest.update({
        where: { id: parseInt(id) },
        data: {
          status: 'Approved',
          approved_by: req.user?.id || null,
          approved_at: new Date()
        }
      }),
      prisma.buyerOrder.update({
        where: { id: reqItem.buyer_order_id },
        data: {
          order_quantity: {
            increment: reqItem.increase_quantity
          }
        }
      })
    ]);

    res.json({ message: 'অর্ডার বৃদ্ধি অনুমোদন করা হয়েছে এবং অর্ডারের কোয়ান্টিটি যোগ করা হয়েছে!' });
  } catch (err) {
    console.error('Error approving order increase:', err);
    res.status(500).json({ message: err.message });
  }
};

// Admin Reject Order Increase Request
exports.rejectOrderIncrease = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.orderIncreaseRequest.update({
      where: { id: parseInt(id) },
      data: {
        status: 'Rejected',
        approved_by: req.user?.id || null,
        approved_at: new Date()
      }
    });

    res.json({ message: 'অর্ডার বৃদ্ধি আবেদন বাতিল করা হয়েছে' });
  } catch (err) {
    console.error('Error rejecting order increase:', err);
    res.status(500).json({ message: err.message });
  }
};

// Admin Approve Re-Winding Request
exports.approveRewinding = async (req, res) => {
  const { id } = req.params;
  try {
    const reqItem = await prisma.rewindingRequest.findUnique({
      where: { id: parseInt(id) }
    });

    if (!reqItem) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (reqItem.status !== 'Pending') {
      return res.status(400).json({ message: `Request is already ${reqItem.status}` });
    }

    // Transactionally update status & add quantity to buyer_orders
    await prisma.$transaction([
      prisma.rewindingRequest.update({
        where: { id: parseInt(id) },
        data: {
          status: 'Approved',
          approved_by: req.user?.id || null,
          approved_at: new Date()
        }
      }),
      prisma.buyerOrder.update({
        where: { id: reqItem.buyer_order_id },
        data: {
          order_quantity: {
            increment: reqItem.rewinding_quantity
          }
        }
      })
    ]);

    res.json({ message: 'রি-ওয়াইন্ডিং অনুমোদন করা হয়েছে এবং কোয়ান্টিটি যোগ করা হয়েছে!' });
  } catch (err) {
    console.error('Error approving rewinding request:', err);
    res.status(500).json({ message: err.message });
  }
};

// Admin Reject Re-Winding Request
exports.rejectRewinding = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.rewindingRequest.update({
      where: { id: parseInt(id) },
      data: {
        status: 'Rejected',
        approved_by: req.user?.id || null,
        approved_at: new Date()
      }
    });

    res.json({ message: 'রি-ওয়াইন্ডিং আবেদন বাতিল করা হয়েছে' });
  } catch (err) {
    console.error('Error rejecting rewinding request:', err);
    res.status(500).json({ message: err.message });
  }
};

// Get Pending Productions List
exports.getPendingProductions = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status && status !== 'All') {
      where.status = status;
    }
    if (req.unitId) {
      where.OR = [
        { unit_id: req.unitId },
        { section: { unit_id: req.unitId } }
      ];
    }

    const list = await prisma.pendingProduction.findMany({
      where,
      include: {
        section: { select: { id: true, name: true } },
        style: { select: { id: true, style_no: true, buyer: { select: { name: true } } } },
        process: { select: { id: true, process_name: true } },
        color: { select: { id: true, color_name: true } },
        unit: { select: { id: true, name: true } },
        employee: { select: { id: true, card_no: true, name: true } }
      },
      orderBy: { id: 'desc' }
    });

    res.json(list);
  } catch (err) {
    console.error('Error fetching pending productions:', err);
    res.status(500).json({ message: err.message });
  }
};

// Approve Single Pending Production -> Insert into production table
exports.approveProduction = async (req, res) => {
  const { id } = req.params;
  const userId = req.user ? req.user.id : null;
  try {
    const reqItem = await prisma.pendingProduction.findUnique({
      where: { id: parseInt(id) }
    });

    if (!reqItem) {
      return res.status(404).json({ message: 'পেন্ডিং প্রোডাকশন রেকর্ড পাওয়া যায়নি!' });
    }

    if (reqItem.status !== 'Pending') {
      return res.status(400).json({ message: `এই রেকর্ডটি ইতোমধ্যে ${reqItem.status} করা হয়েছে!` });
    }

    await prisma.$transaction([
      prisma.production.create({
        data: {
          unit_id: reqItem.unit_id,
          section_id: reqItem.section_id,
          style_id: reqItem.style_id,
          process_id: reqItem.process_id,
          color_id: reqItem.color_id,
          production_date: reqItem.production_date,
          card_no_id: reqItem.card_no_id,
          quantity: reqItem.quantity,
          processed_by: userId || reqItem.requested_by,
          processed_date: new Date()
        }
      }),
      prisma.pendingProduction.update({
        where: { id: parseInt(id) },
        data: {
          status: 'Approved',
          approved_by: userId,
          approved_at: new Date()
        }
      })
    ]);

    res.json({ message: 'প্রোডাকশন অনুমোদন করা হয়েছে এবং প্রোডাকশন টেবিলে জমা হয়েছে!' });
  } catch (err) {
    console.error('Error approving production:', err);
    res.status(500).json({ message: err.message });
  }
};

// Reject Single Pending Production
exports.rejectProduction = async (req, res) => {
  const { id } = req.params;
  const userId = req.user ? req.user.id : null;
  try {
    const reqItem = await prisma.pendingProduction.findUnique({
      where: { id: parseInt(id) }
    });

    if (!reqItem) {
      return res.status(404).json({ message: 'পেন্ডিং প্রোডাকশন রেকর্ড পাওয়া যায়নি!' });
    }

    if (reqItem.status !== 'Pending') {
      return res.status(400).json({ message: `এই রেকর্ডটি ইতোমধ্যে ${reqItem.status} করা হয়েছে!` });
    }

    await prisma.pendingProduction.update({
      where: { id: parseInt(id) },
      data: {
        status: 'Rejected',
        approved_by: userId,
        approved_at: new Date()
      }
    });

    res.json({ message: 'প্রোডাকশন এন্ট্রি বাতিল করা হয়েছে!' });
  } catch (err) {
    console.error('Error rejecting production:', err);
    res.status(500).json({ message: err.message });
  }
};

// Bulk Approve Pending Productions
exports.bulkApproveProductions = async (req, res) => {
  const { ids } = req.body;
  const userId = req.user ? req.user.id : null;
  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'অনুমোদনের জন্য কমপক্ষে একটি রেকর্ড নির্বাচন করুন!' });
    }

    const intIds = ids.map(i => parseInt(i)).filter(i => !isNaN(i));
    const pendingItems = await prisma.pendingProduction.findMany({
      where: {
        id: { in: intIds },
        status: 'Pending'
      }
    });

    if (pendingItems.length === 0) {
      return res.status(400).json({ message: 'নির্বাচিত রেকর্ডগুলোর মধ্যে কোনো পেন্ডিং এন্ট্রি নেই!' });
    }

    const now = new Date();
    const prodData = pendingItems.map(item => ({
      unit_id: item.unit_id,
      section_id: item.section_id,
      style_id: item.style_id,
      process_id: item.process_id,
      color_id: item.color_id,
      production_date: item.production_date,
      card_no_id: item.card_no_id,
      quantity: item.quantity,
      processed_by: userId || item.requested_by,
      processed_date: now
    }));

    await prisma.$transaction([
      prisma.production.createMany({ data: prodData }),
      prisma.pendingProduction.updateMany({
        where: { id: { in: pendingItems.map(p => p.id) } },
        data: {
          status: 'Approved',
          approved_by: userId,
          approved_at: now
        }
      })
    ]);

    res.json({
      message: `${pendingItems.length} টি প্রোডাকশন এন্ট্রি সফলভাবে অনুমোদন হয়ে প্রোডাকশন টেবিলে জমা হয়েছে!`,
      count: pendingItems.length
    });
  } catch (err) {
    console.error('Error bulk approving productions:', err);
    res.status(500).json({ message: err.message });
  }
};

// Bulk Reject Pending Productions
exports.bulkRejectProductions = async (req, res) => {
  const { ids } = req.body;
  const userId = req.user ? req.user.id : null;
  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'বাতিলের জন্য কমপক্ষে একটি রেকর্ড নির্বাচন করুন!' });
    }

    const intIds = ids.map(i => parseInt(i)).filter(i => !isNaN(i));
    const result = await prisma.pendingProduction.updateMany({
      where: {
        id: { in: intIds },
        status: 'Pending'
      },
      data: {
        status: 'Rejected',
        approved_by: userId,
        approved_at: new Date()
      }
    });

    res.json({
      message: `${result.count} টি প্রোডাকশন এন্ট্রি বাতিল করা হয়েছে!`,
      count: result.count
    });
  } catch (err) {
    console.error('Error bulk rejecting productions:', err);
    res.status(500).json({ message: err.message });
  }
};
