const { z } = require('zod');

const text = (label, min, max) => z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long.`);
const username = z.string().trim().min(3, 'Username must contain at least 3 characters.').max(50).regex(/^[A-Za-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens.');
const password = z.string().min(8, 'Password must contain at least 8 characters.').max(72).regex(/[A-Z]/, 'Password needs an uppercase letter.').regex(/[a-z]/, 'Password needs a lowercase letter.').regex(/\d/, 'Password needs a number.');

const register = z.object({
  fullName: text('Full name', 2, 120),
  username,
  email: z.email('Enter a valid email address.').max(160).transform((value) => value.toLowerCase()),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number.'),
  nicNumber: z.string().trim().min(5, 'Enter a valid NIC number.').max(30),
  address: text('Address', 5, 500),
  password,
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });

const login = z.object({ username: text('Username', 1, 160), password: z.string().min(1, 'Password is required.').max(72) });
const inquiry = z.object({ subject: text('Subject', 3, 160), message: text('Message', 10, 2000) });
const claim = z.object({
  policyNumber: text('Policy number', 3, 50),
  claimType: z.enum(['Motor', 'Health', 'Life', 'Home', 'Travel', 'Other']),
  incidentDate: z.iso.date('Select a valid incident date.'),
  incidentLocation: text('Incident location', 3, 240),
  estimatedAmount: z.coerce.number().min(0, 'Amount cannot be negative.').max(100000000),
  description: text('Description', 20, 2500)
}).refine((data) => new Date(data.incidentDate) <= new Date(), { path: ['incidentDate'], message: 'Incident date cannot be in the future.' });
const luhnValid = (number) => {
  let sum = 0;
  let doubleDigit = false;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (doubleDigit) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
};
const supportedCard = (number) => {
  const prefixTwo = Number(number.slice(0, 2));
  const prefixFour = Number(number.slice(0, 4));
  return /^4\d{12}(\d{3})?$/.test(number) || ((prefixTwo >= 51 && prefixTwo <= 55) || (prefixFour >= 2221 && prefixFour <= 2720)) && number.length === 16;
};
const payment = z.object({
  policyNumber: text('Policy number', 3, 50).transform((value) => value.toUpperCase()),
  paymentType: z.enum(['Policy Premium', 'Policy Renewal', 'Claim Excess']),
  amount: z.coerce.number().positive('Amount must be greater than zero.').max(100000000),
  cardholderName: text('Cardholder name', 2, 120),
  cardNumber: z.string().trim().transform((value) => value.replace(/[ -]/g, '')).refine((value) => /^\d{13,19}$/.test(value), 'Enter a valid card number.').refine(supportedCard, 'Only Visa and Mastercard are supported.').refine(luhnValid, 'Enter a valid card number.'),
  expiryMonth: z.coerce.number().int().min(1).max(12),
  expiryYear: z.coerce.number().int().min(new Date().getFullYear()).max(new Date().getFullYear() + 20),
  cvv: z.string().trim().regex(/^\d{3,4}$/, 'Enter a valid security code.')
}).refine((data) => {
  const expiry = new Date(data.expiryYear, data.expiryMonth, 0, 23, 59, 59);
  return expiry >= new Date();
}, { path: ['expiryMonth'], message: 'The card has expired.' });
const feedback = z.object({
  feedbackType: z.enum(['Review', 'Complaint']),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  title: text('Title', 3, 160),
  message: text('Message', 10, 2000)
}).refine((data) => data.feedbackType !== 'Review' || data.rating, { path: ['rating'], message: 'Please rate your experience.' });

const accident = z.object({
  contactNumber: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid contact number.'),
  vehicleRegistrationNumber: text('Vehicle registration number', 2, 30).transform((value) => value.toUpperCase()),
  vehicleType: z.enum(['Car', 'Van', 'Motorcycle', 'Three Wheeler', 'Truck', 'Bus', 'Other']),
  incidentType: z.enum(['Collision', 'Vehicle Damage', 'Fire', 'Theft', 'Other']),
  incidentAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Select a valid incident date and time.'),
  accidentLocation: text('Accident location', 3, 240),
  description: text('Description', 20, 2500)
}).refine((data) => new Date(data.incidentAt) <= new Date(), { path: ['incidentAt'], message: 'Incident date and time cannot be in the future.' });

const agentLogin = z.object({ username: text('Username', 1, 50), password: z.string().min(1, 'Password is required.').max(72) });
const statusUpdate = z.object({
  status: z.enum(['Pending', 'Under Review', 'Agent Contacted', 'Processing', 'Approved', 'Rejected', 'Closed']),
  note: z.string().trim().max(500, 'Note is too long.').optional().default('')
});

const policySelection = z.object({ policyId: z.coerce.number().int().positive('Select a valid policy.') });
const policyUpdate = z.object({
  name: text('Policy name', 3, 100),
  tagline: text('Tagline', 5, 160),
  description: text('Description', 20, 1000),
  annualPremium: z.coerce.number().positive('Annual premium must be greater than zero.').max(100000000),
  coverageLimit: z.coerce.number().positive('Coverage limit must be greater than zero.').max(1000000000),
  deductible: z.coerce.number().min(0, 'Deductible cannot be negative.').max(100000000),
  benefits: z.array(text('Benefit', 3, 200)).min(1, 'Add at least one benefit.').max(12, 'Use no more than 12 benefits.'),
  featured: z.boolean(),
  active: z.boolean()
});

const insuranceRequest = z.object({
  fullName: text('Full name', 2, 120),
  email: z.email('Enter a valid email address.').max(160).transform((value) => value.toLowerCase()),
  contactNumber: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid contact number.'),
  vehicleRegistrationNumber: text('Vehicle registration number', 2, 30).transform((value) => value.toUpperCase()),
  vehicleType: z.enum(['Car', 'Van', 'Motorcycle', 'Three Wheeler', 'Truck', 'Bus', 'Other']),
  vehicleModel: text('Vehicle model', 2, 100),
  manufacturingYear: z.coerce.number().int().min(1950, 'Enter a valid manufacturing year.').max(new Date().getFullYear() + 1, 'Manufacturing year cannot be in the distant future.'),
  preferredPolicyId: z.coerce.number().int().positive('Select a preferred insurance type.'),
  additionalDetails: z.string().trim().max(2000, 'Additional details are too long.').optional().default('')
});
const insuranceRequestUpdate = z.object({
  status: z.enum(['Pending','Contacted','Quoted','Converted','Closed']),
  note: z.string().trim().max(500, 'Note is too long.').optional().default('')
});

module.exports = { register, login, inquiry, claim, payment, feedback, accident, agentLogin, statusUpdate, policySelection, policyUpdate, insuranceRequest, insuranceRequestUpdate };
