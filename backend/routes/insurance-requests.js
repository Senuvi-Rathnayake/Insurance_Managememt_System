const express = require('express');
const crypto = require('node:crypto');
const db = require('../database/h2');
const schemas = require('../validation/schemas');
const { validate } = require('../middleware/validate');
const { requireCustomer } = require('../middleware/auth');

const router = express.Router();
router.use(requireCustomer);

router.post('/insurance-requests', validate(schemas.insuranceRequest), async (req, res, next) => {
  try {
    const d = req.validated;
    const policy = await db.query('SELECT id, name FROM insurance_policies WHERE id=$1 AND active=TRUE', [d.preferredPolicyId]);
    if (!policy.rows[0]) return res.status(404).json({ message: 'The selected insurance type is not currently available.' });
    const reference = `INS-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await db.query(`INSERT INTO insurance_requests
      (reference_number, user_id, full_name, email, contact_number, vehicle_registration_number,
       vehicle_type, vehicle_model, manufacturing_year, preferred_policy_id, preferred_insurance_type, additional_details)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, [reference, req.user.id, d.fullName, d.email,
      d.contactNumber, d.vehicleRegistrationNumber, d.vehicleType, d.vehicleModel, d.manufacturingYear,
      d.preferredPolicyId, policy.rows[0].name, d.additionalDetails || null]);
    const created = await db.query(`SELECT reference_number, full_name, email, contact_number, vehicle_registration_number,
      vehicle_type, vehicle_model, manufacturing_year, preferred_insurance_type, additional_details, status, submitted_at
      FROM insurance_requests WHERE reference_number=$1`, [reference]);
    return res.status(201).json({
      message:'Your vehicle insurance request has been submitted successfully. An insurance agent will contact you to discuss the available options and guide you through the next steps.',
      request:created.rows[0]
    });
  } catch (error) { return next(error); }
});

router.get('/insurance-requests', async (req, res, next) => {
  try {
    const result = await db.query(`SELECT reference_number, vehicle_registration_number, vehicle_type, vehicle_model,
      manufacturing_year, preferred_insurance_type, status, agent_note, submitted_at, updated_at
      FROM insurance_requests WHERE user_id=$1 ORDER BY submitted_at DESC`, [req.user.id]);
    return res.json(result.rows);
  } catch (error) { return next(error); }
});

module.exports = router;
