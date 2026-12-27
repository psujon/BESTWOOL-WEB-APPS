const { prisma } = require('../db');

exports.getAll = async (req, res) => {
  try {
    // Sections are global across all units in the company
    const sections = await prisma.section.findMany({
      include: {
        department: {
          select: { id: true, name: true, code: true }
        }
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }]
    });
    res.json(sections);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.create = async (req, res) => {
  const { name, code, uom, status, department_id } = req.body;
  const userId = req.user ? req.user.id : null;

  try {
    const section = await prisma.section.create({
      data: { 
        name, 
        code, 
        uom: uom || 'Pcs',
        status: status || 'Active',
        department_id: department_id ? parseInt(department_id) : null,
        unit_id: null, // Global
        processed_by: userId,
        processed_date: new Date()
      },
      include: {
        department: {
          select: { id: true, name: true, code: true }
        }
      }
    });
    res.status(201).json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { name, code, uom, status, department_id } = req.body;
  const userId = req.user ? req.user.id : null;
  try {
    const section = await prisma.section.update({
      where: { id: parseInt(id) },
      data: { 
        name, 
        code, 
        uom: uom || 'Pcs',
        status,
        department_id: department_id ? parseInt(department_id) : null,
        unit_id: null, // Global
        processed_by: userId,
        processed_date: new Date()
      },
      include: {
        department: {
          select: { id: true, name: true, code: true }
        }
      }
    });
    res.json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.section.delete({
      where: { id: parseInt(id) }
    });
    res.json({ message: 'Section deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
