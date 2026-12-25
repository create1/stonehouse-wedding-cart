/**
 * Wedding Quote Submission API
 * Sends email notifications via Resend — no database required for MVP
 */

const { Resend } = require('resend');

const PROTEIN_NAMES = {
  vegetarian: 'Vegetarian',
  chicken:    'Chicken',
  fish:       'Fish',
  steak:      'Steak',
  outside:    'Outside Catering (Approved Vendor)',
};

const BEVERAGE_NAMES = {
  'beer-wine':      'Beer & Wine',
  'premium':        'Premium',
  'top-shelf':      'Top Shelf',
  'premium-liquor': 'Top Shelf',
};

const BEVERAGE_INCLUDES = {
  'beer-wine':      ['Domestic & imported beer', 'Red & white wine', '4-hour bar service', 'Professional bartender'],
  'premium':        ['Premium beer selection', 'Premium wine selection', 'Full liquor bar', '4-hour bar service'],
  'top-shelf':      ['Craft beer selection', 'Premium wine selection', 'Top-shelf liquor', '5-hour bar service'],
  'premium-liquor': ['Craft beer selection', 'Premium wine selection', 'Top-shelf liquor', '5-hour bar service'],
};

const FLORAL_NAMES = {
  intimate: 'Intimate',
  classic:  'Classic',
  elegant:  'Elegant',
  luxury:   'Luxury',
};

const FLORAL_PRICES = {
  intimate: '$1,500', classic: '$2,500', elegant: '$5,000', luxury: '$10,000',
};

const FLORAL_INCLUDES = {
  intimate: ['Bridal bouquet', '4 bridesmaid bouquets', '5 boutonnieres', 'Centerpieces (10 tables)'],
  classic:  ['Everything in Intimate', 'Ceremony arch flowers', 'Cocktail arrangements', 'Centerpieces (15 tables)'],
  elegant:  ['Everything in Classic', 'Premium flower varieties', 'Large ceremony installations', 'Centerpieces (25 tables)'],
  luxury:   ['Everything in Elegant', 'Premium imported flowers', 'Room transformations', 'Ceiling installations'],
};

const VENUE_NAMES = {
  premiumEventCap: 'Full Building Buyout',
};

function formatEventDate(value) {
  const iso = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Not selected';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

function fmt(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n || 0);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { cart, quote, contact } = req.body;

    if (!cart || !contact?.name || !contact?.email || !contact?.phone) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(contact.email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const quoteNumber = `WQ-${Date.now().toString(36).toUpperCase()}`;
    const grandTotal  = quote?.totals?.grandTotal || 0;
    const eventDate   = formatEventDate(cart?.venue?.date);

    if (!process.env.RESEND_API_KEY) {
      console.error('RESEND_API_KEY is not set');
      return res.status(500).json({ error: 'Email service not configured.' });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const fromAddress = process.env.FROM_EMAIL
      ? `Stone House Events <${process.env.FROM_EMAIL}>`
      : 'Stone House Events <onboarding@resend.dev>';

    const adminEmails = process.env.ADMIN_EMAILS
      ? process.env.ADMIN_EMAILS.split(',').map(e => e.trim())
      : ['bookings@stonehouse.io'];

    const emailArgs = { cart, quote, contact, quoteNumber, eventDate, grandTotal };

    const adminResult = await resend.emails.send({
      from:     fromAddress,
      to:       adminEmails,
      reply_to: contact.email,
      subject:  `New Event Quote: ${contact.name} — ${fmt(grandTotal)} — ${eventDate}`,
      html:     buildEmailHTML(emailArgs, true),
    });

    if (adminResult.error) {
      console.error('Admin email error:', JSON.stringify(adminResult.error));
      return res.status(500).json({ error: `Email failed: ${adminResult.error.message || JSON.stringify(adminResult.error)}` });
    }

    await resend.emails.send({
      from:    fromAddress,
      to:      contact.email,
      subject: `Your Event Quote #${quoteNumber} — Stone House`,
      html:    buildEmailHTML(emailArgs, false),
    }).catch(err => console.error('Customer email error:', err));

    return res.status(200).json({ success: true, quoteNumber, message: 'Quote submitted successfully' });

  } catch (error) {
    console.error('Quote submission error:', error.message, error);
    return res.status(500).json({ error: error.message || 'Failed to process quote. Please contact us at bookings@stonehouse.io' });
  }
};

function buildEmailHTML({ cart, quote, contact, quoteNumber, eventDate, grandTotal }, isAdmin) {
  const guestCount  = cart?.guestCount || 0;
  const venueType   = cart?.venue?.type;
  const venueHours  = cart?.venue?.hours;
  const cateringMode = cart?.catering?.mode || 'custom';
  const cateringPkg  = cart?.catering?.package;
  const pkgStyle     = cart?.catering?.packageStyle || 'plated';
  const protein1    = cart?.catering?.protein1;
  const protein2    = cart?.catering?.protein2;
  const sidesQty    = cart?.catering?.sidesQty || 0;
  const serviceStyle = cart?.catering?.serviceStyle || 'buffet';
  const hasDessert   = cart?.catering?.dessert || false;
  const appsQty     = cart?.catering?.appetizersQty || 0;
  const bevPackage  = cart?.beverages?.package;
  const floralPkg   = cart?.addOns?.floral;
  const hasPhoto    = cart?.addOns?.photography;
  const hasPlanner  = cart?.addOns?.weddingPlanner;
  const hasDJ       = cart?.addOns?.dj;

  const venueCost     = quote?.venue?.cost               || 0;
  const cateringTotal = quote?.catering?.total            || 0;
  const cateringBase  = quote?.catering?.baseCost         || 0;
  const sidesTotal    = quote?.catering?.sides?.cost      || 0;
  const dessertCost   = quote?.catering?.dessertCost       || 0;
  const appsTotal     = quote?.catering?.appetizers?.cost || 0;
  const bevTotal      = quote?.beverages?.total           || 0;
  const serviceFee    = quote?.serviceFee?.amount         || 0;
  const floralCost    = quote?.addOns?.floral?.cost       || 0;
  const photoCost     = quote?.addOns?.photography?.cost  || 0;
  const plannerCost   = quote?.addOns?.weddingPlanner?.cost || 0;
  const djCost        = quote?.addOns?.dj?.cost           || 0;
  const salesTax      = quote?.totals?.salesTax           || 0;
  const season        = quote?.season                     || '';

  const sh = (title) =>
    `<tr><td colspan="2" style="padding:22px 0 6px;">
      <strong style="font-size:0.95rem;color:#8B4053;display:block;border-bottom:2px solid #D4AF37;padding-bottom:4px;">${title}</strong>
    </td></tr>`;

  const r = (label, value, sub) =>
    `<tr>
      <td style="padding:7px 12px 7px 0;color:#444;vertical-align:top;line-height:1.5;">
        ${label}${sub ? `<br><span style="font-size:0.78rem;color:#999;">${sub}</span>` : ''}
      </td>
      <td style="padding:7px 0;text-align:right;font-weight:600;color:#222;vertical-align:top;white-space:nowrap;min-width:80px;">${value || ''}</td>
    </tr>`;

  const note = (text) =>
    `<tr><td colspan="2" style="padding:2px 0 8px;font-size:0.78rem;color:#bbb;font-style:italic;">${text}</td></tr>`;

  const divRow = () =>
    `<tr><td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:6px 0;"></td></tr>`;

  let rows = '';

  // Contact
  rows += sh('📋 Contact Information');
  rows += r('Name', contact.name);
  rows += r('Email', `<a href="mailto:${contact.email}" style="color:#D4AF37;">${contact.email}</a>`);
  rows += r('Phone', `<a href="tel:${contact.phone}" style="color:#D4AF37;">${contact.phone}</a>`);
  if (contact.preferredContact) rows += r('Preferred Contact', contact.preferredContact);
  if (contact.message) rows += r('Message', `<em style="color:#666;">${contact.message}</em>`);

  // Event
  rows += sh('📅 Event Details');
  rows += r('Event Date', eventDate);
  rows += r('Guest Count', `${guestCount} guests`);
  if (season) rows += r('Season', season);

  // Venue
  rows += sh('🏛️ Venue');
  if (venueType) {
    const vName = VENUE_NAMES[venueType] || venueType;
    const vSub = 'Exclusive all-day access · Lounge, Great Hall, Show Room, Courtyard, Cavern & Parlour';
    rows += r(vName, fmt(venueCost), vSub);
  } else {
    rows += r('Venue', fmt(venueCost));
  }

  // Catering
  rows += sh('🍽️ Catering');

  if (cateringMode === 'package' && cateringPkg) {
    // Reception Package mode
    const PACKAGE_NAMES = { prospector: 'Prospector', brewmaster: 'Brewmaster', motherLode: 'Mother Lode' };
    const PACKAGE_PRICES = {
      prospector:  { plated: 69, familyStyle: 79 },
      brewmaster:  { plated: 79, familyStyle: 89 },
      motherLode:  { plated: 89, familyStyle: 99 },
    };
    const pkgName = PACKAGE_NAMES[cateringPkg] || cateringPkg;
    const pkgPricePerPerson = PACKAGE_PRICES[cateringPkg]?.[pkgStyle] || PACKAGE_PRICES[cateringPkg]?.plated || 0;
    const pkgStyleLabel = pkgStyle === 'familyStyle' ? 'Family Style Service' : 'Plated Service';

    const pkgBase = pkgPricePerPerson * guestCount;
    rows += r(`${pkgName} Reception Package`, fmt(pkgBase),
      `${pkgStyleLabel} · $${pkgPricePerPerson}/person × ${guestCount} guests`);
    rows += note("Package includes: hors d'oeuvres, salad, 2 entrées, vegetarian option, 2 sides, beverage station, china, silverware, cake cutting & screen/mic");
    if (sidesQty > 0) {
      rows += r(
        `Additional Sides — ${sidesQty} side dish${sidesQty > 1 ? 'es' : ''}`,
        fmt(sidesTotal),
        `${guestCount} guests × $6/person × ${sidesQty} side${sidesQty > 1 ? 's' : ''} · Final selections confirmed during planning`
      );
    }
    if (appsQty > 0) {
      rows += r(
        `Passed Appetizers — ${appsQty} appetizer${appsQty > 1 ? 's' : ''}`,
        fmt(appsTotal),
        `${guestCount} guests × $5/person × ${appsQty} appetizer${appsQty > 1 ? 's' : ''} · Final selections confirmed during planning`
      );
    }
    if (hasDessert) {
      rows += r('Dessert Course', fmt(dessertCost), `${guestCount} guests × $10/person · Final selection confirmed during planning`);
    }
    rows += note('All-inclusive pricing — 25% service fee applies to all food & beverage');

  } else if (protein1 === 'outside') {
    rows += r('Outside Catering', fmt(1000), 'Weekday outside catering fee. No kitchen use is allowed. Plates and table settings are included only with Stone House catering. Rental options are available.');

  } else {
    // Custom catering mode
    rows += note('All catering includes salad course');
    if (protein1) rows += r(`Entrée 1: ${PROTEIN_NAMES[protein1] || protein1}`, '');
    if (protein2) rows += r(`Entrée 2: ${PROTEIN_NAMES[protein2] || protein2}`, '');
    if (cateringTotal > 0) {
      const ppp = guestCount > 0 ? fmt(cateringTotal / guestCount) : '';
      rows += r(`${guestCount} guests × ${ppp}/person`, fmt(cateringTotal));
    }
    if (sidesQty > 0) {
      rows += r(
        `Additional Sides — ${sidesQty} side dish${sidesQty > 1 ? 'es' : ''}`,
        fmt(sidesTotal),
        `${guestCount} guests × $6/person × ${sidesQty} side${sidesQty > 1 ? 's' : ''} · Final selections confirmed during planning`
      );
    }
    if (appsQty > 0) {
      rows += r(
        `Passed Appetizers — ${appsQty} appetizer${appsQty > 1 ? 's' : ''}`,
        fmt(appsTotal),
        `${guestCount} guests × $5/person × ${appsQty} appetizer${appsQty > 1 ? 's' : ''} · Final selections confirmed during planning`
      );
    }

    // Service style
    const styleLabels = { buffet: 'Buffet (included)', familyStyle: 'Family Style (+$10/person)', plated: 'Plated (+$10/person · highest entrée price applies)' };
    rows += r('Style of Service', styleLabels[serviceStyle] || serviceStyle, 'All prices include catering rentals, plates & flatware');

    // Dessert
    if (hasDessert) {
      rows += r('Dessert Course', fmt(dessertCost), `${guestCount} guests × $10/person · Final selection confirmed during planning`);
    } else {
      rows += note('Dessert not included — can be added at $10/person');
    }
  }

  // Bar
  if (bevPackage) {
    rows += sh('🍷 Bar Service');
    const bName = BEVERAGE_NAMES[bevPackage] || bevPackage;
    const bInc  = (BEVERAGE_INCLUDES[bevPackage] || []).join(' · ');
    rows += r(bName, fmt(bevTotal), bInc);
  }

  // Service Fee
  if (serviceFee > 0) {
    rows += sh('📋 Service Fee');
    rows += r('25% Service Fee (food & beverage)', fmt(serviceFee),
      `Taxable · Applied to ${fmt(cateringTotal + bevTotal)} food & beverage total`);
  }

  // Add-ons
  const hasAddOns = floralPkg || hasPhoto || hasPlanner || hasDJ;
  if (hasAddOns) {
    rows += sh('✨ Add-On Services');
    rows += note('All add-on services are tax-exempt');
    if (floralPkg) {
      const fName = `${FLORAL_NAMES[floralPkg] || floralPkg} — ${FLORAL_PRICES[floralPkg] || ''}`;
      const fInc  = (FLORAL_INCLUDES[floralPkg] || []).join(' · ');
      rows += r(`Floral: ${fName}`, fmt(floralCost), fInc);
    }
    if (hasPhoto) {
      rows += r('Professional Photography', fmt(photoCost),
        '8 hours of coverage · 2 photographers · 500+ edited images');
    }
    if (hasPlanner) {
      rows += r('Event Planning', fmt(plannerCost),
        'Day-of coordination · Timeline creation · Vendor management');
    }
    if (hasDJ) {
      rows += r('DJ Entertainment', fmt(djCost),
        '5 hours of service · Professional sound system · Dance floor lighting');
    }
  }

  // Financial summary
  rows += sh('💰 Financial Summary');
  // Use base catering + add-ons (not catering.total) to avoid double-counting sides/apps/dessert
  const taxableBase = cateringBase + sidesTotal + appsTotal + dessertCost + bevTotal + serviceFee;
  const nonTaxable  = venueCost + floralCost + photoCost + plannerCost + djCost;
  rows += r('Taxable Subtotal (catering, bar & service fee)', fmt(taxableBase));
  rows += r('Non-Taxable Subtotal (venue & add-ons)', fmt(nonTaxable));
  rows += r('Sales Tax (8.875% on taxable items)', fmt(salesTax));
  rows += divRow();
  rows += `<tr>
    <td style="padding:14px 0 0;font-size:1.2rem;font-weight:700;color:#D4AF37;">ESTIMATED TOTAL</td>
    <td style="padding:14px 0 0;text-align:right;font-size:1.2rem;font-weight:700;color:#D4AF37;">${fmt(grandTotal)}</td>
  </tr>`;

  const headerTitle = isAdmin
    ? `New Event Quote — ${contact.name}`
    : `Thank You, ${contact.name}!`;
  const headerSub = isAdmin
    ? `Quote #${quoteNumber} · ${eventDate} · ${guestCount} guests`
    : `We've received your event quote request — #${quoteNumber}`;

  const nextSteps = !isAdmin ? `
    <div style="background:#FFF8DC;border-left:4px solid #D4AF37;padding:14px 18px;border-radius:4px;margin:28px 0 0;">
      <strong>What Happens Next?</strong>
      <ul style="margin:8px 0 0;padding-left:20px;color:#555;line-height:1.9;">
        <li>Our team will review your quote within 24 hours</li>
        <li>We'll reach out via ${contact.preferredContact || 'email'} to discuss your vision</li>
        <li>We'll schedule a private tour of the venue</li>
      </ul>
    </div>
    <div style="text-align:center;margin-top:24px;">
      <a href="tel:+15302655050" style="background:#D4AF37;color:white;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:700;display:inline-block;">(530) 265-5050</a>
    </div>` : '';

  return `<!DOCTYPE html>
<html><body style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#333;background:#f5f5f5;">
  <div style="background:linear-gradient(135deg,#D4AF37,#8B4053);padding:32px 28px;border-radius:8px 8px 0 0;text-align:center;">
    <h1 style="color:white;margin:0 0 8px;font-size:1.5rem;">${headerTitle}</h1>
    <p style="color:rgba(255,255,255,0.88);margin:0;font-size:0.95rem;">${headerSub}</p>
  </div>
  <div style="background:#fff;border:1px solid #ddd;border-top:none;padding:28px 32px;border-radius:0 0 8px 8px;">
    <table width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    ${nextSteps}
    <p style="color:#bbb;font-size:0.78rem;text-align:center;margin-top:28px;line-height:1.7;">
      Stone House · 107 Sacramento Street, Nevada City, CA 95959<br>
      bookings@stonehouse.io<br>
      This is an estimate. All pricing is subject to availability and final contract terms.
    </p>
  </div>
</body></html>`;
}
