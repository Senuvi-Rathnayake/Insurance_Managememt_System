const express = require('express');
const crypto = require('node:crypto');
const db = require('../database/h2');
const schemas = require('../validation/schemas');
const { validate } = require('../middleware/validate');
const { requireCustomer } = require('../middleware/auth');

const router = express.Router();
router.use(requireCustomer);

function mapPolicy(row) {
  return { ...row, benefits: JSON.parse(row.benefits || '[]') };
}

async function selectedPolicy(userId) {
  const result = await db.query(`SELECT up.id AS selection_id, up.policy_number, up.status AS selection_status,
    up.selected_at, up.updated_at AS selection_updated_at, p.*
    FROM user_policies up JOIN insurance_policies p ON p.id=up.policy_id WHERE up.user_id=$1`, [userId]);
  return result.rows[0] ? mapPolicy(result.rows[0]) : null;
}

router.get('/policies', async (req, res, next) => {
  try {
    const result = await db.query(`SELECT id, code, name, tagline, description, annual_premium, coverage_limit,
      deductible, benefits, featured, active, display_order, updated_at
      FROM insurance_policies WHERE active=TRUE ORDER BY display_order, annual_premium`);
    return res.json(result.rows.map(mapPolicy));
  } catch (error) { return next(error); }
});

router.get('/my-policy', async (req, res, next) => {
  try { return res.json({ policy: await selectedPolicy(req.user.id) }); }
  catch (error) { return next(error); }
});

router.post('/my-policy', validate(schemas.policySelection), async (req, res, next) => {
  try {
    const policy = await db.query('SELECT id FROM insurance_policies WHERE id=$1 AND active=TRUE', [req.validated.policyId]);
    if (!policy.rows[0]) return res.status(404).json({ message: 'That policy is not currently available.' });
    const existing = await db.query('SELECT id FROM user_policies WHERE user_id=$1', [req.user.id]);
    if (existing.rows[0]) {
      await db.query(`UPDATE user_policies SET policy_id=$1, status='Active', updated_at=CURRENT_TIMESTAMP WHERE user_id=$2`, [req.validated.policyId, req.user.id]);
    } else {
      const number = `MOT-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      await db.query('INSERT INTO user_policies (user_id, policy_id, policy_number) VALUES ($1,$2,$3)', [req.user.id, req.validated.policyId, number]);
    }
    return res.json({ message: 'Your vehicle insurance policy has been selected successfully.', policy: await selectedPolicy(req.user.id) });
  } catch (error) { return next(error); }
});

module.exports = router;
