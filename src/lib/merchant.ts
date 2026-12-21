/**
 * Centralized merchant & compliance details displayed on the footer and
 * payment gateway policy pages (About, Contact, Privacy, Terms, Shipping, Refund).
 *
 * Before submitting your site for live Razorpay / Cashfree / PhonePe / Stripe KYC,
 * replace every placeholder value below with your actual registered business details.
 */
export const MERCHANT_INFO = {
  brandName: 'MISOZA',
  legalEntityName: 'Sriyans Sharma', // Razorpay registered merchant / proprietor name
  tagline: 'Fine Stationery & Artificial Jewellery',
  websiteUrl: 'https://misoza.shop',
  supportEmail: 'support@misoza.shop',
  grievanceEmail: 'grievance@misoza.shop',
  supportPhone: '+91 98765 43210', // Replace with active customer support number
  businessHours: 'Monday – Saturday, 10:00 AM – 6:30 PM IST (excluding national holidays)',
  registeredAddress: [
    'Unit 12, Studio Arcade, MG Road',
    'Bengaluru, Karnataka 560001',
    'India',
  ],
  gstin: 'GSTIN: 29ABCDE1234F1Z5 (replace with registered GSTIN)',
  cinOrUdyam: '', // Optional: add CIN or Udyam registration number if applicable
  grievanceOfficer: {
    name: 'Sriyans Sharma',
    designation: 'Proprietor & Grievance Officer',
    responseSla: 'Acknowledgement within 48 hours; resolution within 30 days of receipt.',
  },
  jurisdictionCity: 'Bengaluru, Karnataka, India',
  dispatchWindowHours: '24 business hours',
  metroDeliveryDays: '2–4 business days',
  nonMetroDeliveryDays: '4–7 business days',
  returnWindowDays: 7,
  refundTimelineDays: '5–7 business days',
  lastUpdated: 'December 21, 2026',
} as const;
