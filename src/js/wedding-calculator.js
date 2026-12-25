/**
 * Wedding Quote Calculator
 * Handles all pricing calculations including tax for wedding packages
 * Nevada County, California
 */

import { WEDDING_PRICING_CONFIG, WeddingPricingHelpers } from './wedding-pricing-config.js';

export class WeddingCalculator {
  
  constructor(venueCity = 'nevada-city') {
    this.venueCity = venueCity;
    this.taxRate = this.getTaxRate(venueCity);
  }

  /**
   * Get tax rate based on venue city
   */
  getTaxRate(city) {
    const taxConfig = WEDDING_PRICING_CONFIG.salesTax;
    const cityKey = city?.toLowerCase().replace(/\s+/g, '-') || 'unincorporated';
    const cityTax = taxConfig.ratesByCity[cityKey];
    
    return cityTax ? cityTax.rate : taxConfig.defaultRate;
  }

  /**
   * Calculate venue rental cost
   */
  calculateVenueCost(date, venueTypeId, hours = null) {
    const venueOption = WEDDING_PRICING_CONFIG.venue.options[venueTypeId];
    if (!venueOption) return 0;

    const rate = WeddingPricingHelpers.getVenueRate(date, venueTypeId);
    if (!rate) return 0;

    // Premium Event Cap is flat rate
    if (venueOption.isFlat) {
      return rate;
    }

    // Hourly rentals
    const duration = Math.max(hours || venueOption.minimumHours, venueOption.minimumHours);
    return rate * duration;
  }

  /**
   * Calculate average protein price from 2 selections
   */
  calculateAverageProteinPrice(protein1Id, protein2Id) {
    const proteins = WEDDING_PRICING_CONFIG.catering.proteins;
    const protein1 = proteins.find(p => p.id === protein1Id);
    const protein2 = proteins.find(p => p.id === protein2Id);

    if (!protein1 && !protein2) return 0;

    // If outside catering is selected, return 0 (flat fee handled separately)
    if (protein1Id === 'outside' || protein2Id === 'outside') return 0;

    // If only one protein selected
    if (!protein2) return protein1?.pricePerPerson || 0;
    if (!protein1) return protein2?.pricePerPerson || 0;

    // If two proteins selected, return average
    return (protein1.pricePerPerson + protein2.pricePerPerson) / 2;
  }

  /**
   * Calculate catering total
   */
  /**
   * Get the highest protein price from selections (used for Plated — highest price prevails)
   */
  calculateMaxProteinPrice(protein1Id, protein2Id) {
    const proteins = WEDDING_PRICING_CONFIG.catering.proteins;
    const p1 = proteins.find(p => p.id === protein1Id);
    const p2 = proteins.find(p => p.id === protein2Id);
    if (!p1 && !p2) return 0;
    if (protein1Id === 'outside' || protein2Id === 'outside') return 0;
    if (!p2) return p1?.pricePerPerson || 0;
    if (!p1) return p2?.pricePerPerson || 0;
    return Math.max(p1.pricePerPerson, p2.pricePerPerson);
  }

    calculateCateringTotal(guestCount, protein1Id, protein2Id, sidesQty = 0, appetizersQty = 0, serviceStyle = 'buffet', includeDessert = false) {
    // Check if outside catering is selected
    if (protein1Id === 'outside' || protein2Id === 'outside') {
      return {
        avgProteinPrice: 0,
        baseCatering: WEDDING_PRICING_CONFIG.catering.outsideCateringFee,
        sidesCount: 0,
        sidesCost: 0,
        appetizersCount: 0,
        appetizersCost: 0,
        serviceStyleName: 'N/A',
        serviceStyleUpcharge: 0,
        dessertCost: 0,
        total: WEDDING_PRICING_CONFIG.catering.outsideCateringFee,
        isOutsideCatering: true
      };
    }

    const avgProteinPrice = this.calculateAverageProteinPrice(protein1Id, protein2Id);

    // Service style upcharge per person
    const styleConfig = WEDDING_PRICING_CONFIG.catering.serviceStyles?.find(s => s.id === serviceStyle);
    const styleUpcharge = styleConfig?.upcharge || 0;

    // For Plated: highest protein price prevails across full guest count
    const baseProteinPrice = styleConfig?.usesMaxProteinPrice
      ? this.calculateMaxProteinPrice(protein1Id, protein2Id)
      : avgProteinPrice;
    const effectivePrice = baseProteinPrice + styleUpcharge;

    const baseCatering = effectivePrice * guestCount;

    const sidesTotal = sidesQty * WEDDING_PRICING_CONFIG.catering.sides.pricePerPerson * guestCount;
    const appetizersTotal = appetizersQty * WEDDING_PRICING_CONFIG.catering.appetizers.pricePerPerson * guestCount;

    // Optional dessert
    const dessertPrice = WEDDING_PRICING_CONFIG.catering.dessert?.pricePerPerson;
    const dessertCost = includeDessert ? dessertPrice * guestCount : 0;

    return {
      avgProteinPrice,
      maxProteinPrice: this.calculateMaxProteinPrice(protein1Id, protein2Id),
      baseProteinPrice,
      usesMaxProteinPrice: styleConfig?.usesMaxProteinPrice || false,
      styleUpcharge,
      effectivePrice,
      serviceStyleName: styleConfig?.name || 'Buffet',
      baseCatering,
      sidesCount: sidesQty,
      sidesCost: sidesTotal,
      appetizersCount: appetizersQty,
      appetizersCost: appetizersTotal,
      dessertCost,
      total: baseCatering + sidesTotal + appetizersTotal + dessertCost
    };
  }

  /**
   * Calculate beverage total
   */
  calculateBeverageTotal(guestCount, packageId) {
    if (!packageId) return 0;

    const bevPackage = WEDDING_PRICING_CONFIG.beverages.packages.find(p => p.id === packageId);
    if (!bevPackage) return 0;

    return bevPackage.pricePerPerson * guestCount;
  }

  /**
   * Calculate service fee (25% on food and beverage)
   */
  calculateServiceFee(cateringTotal, beverageTotal) {
    const feeConfig = WEDDING_PRICING_CONFIG.fees.serviceFee;
    return (cateringTotal + beverageTotal) * feeConfig.rate;
  }

  /**
   * Calculate complete wedding quote with all fees and taxes
   */
  calculateCompleteQuote(cart) {
    // === VENUE ===
    const venueCost = this.calculateVenueCost(
      cart.venue.date,
      cart.venue.type,
      cart.venue.hours
    );

    // === CATERING ===
    // Support both reception package mode and custom catering mode
    let catering;
    if (cart.catering?.mode === 'package' && cart.catering?.package) {
      const pkg = WEDDING_PRICING_CONFIG.receptionPackages?.[cart.catering.package];
      if (pkg) {
        const styleKey = cart.catering.packageStyle === 'familyStyle' ? 'familyStylePrice' : 'platedPrice';
        const pricePerPerson = pkg[styleKey] || pkg.platedPrice;
        const baseTotal = pricePerPerson * cart.guestCount;
        const sidesQty = cart.catering.sidesQty || 0;
        const appetizersQty = cart.catering.appetizersQty || 0;
        const includeDessert = !!cart.catering.dessert;
        const sidesCost = sidesQty * (WEDDING_PRICING_CONFIG.catering.sides?.pricePerPerson || 6) * cart.guestCount;
        const appetizersCost = appetizersQty * (WEDDING_PRICING_CONFIG.catering.appetizers?.pricePerPerson || 5) * cart.guestCount;
        const dessertCost = includeDessert
          ? (WEDDING_PRICING_CONFIG.catering.dessert?.pricePerPerson || 10) * cart.guestCount
          : 0;
        catering = {
          total: baseTotal + sidesCost + appetizersCost + dessertCost,
          baseCatering: baseTotal,
          sidesCount: sidesQty,
          sidesCost,
          appetizersCount: appetizersQty,
          appetizersCost,
          dessertCost,
          avgProteinPrice: pricePerPerson,
          maxProteinPrice: pricePerPerson,
          baseProteinPrice: pricePerPerson,
          packageMode: true,
          packageId: cart.catering.package,
          packageName: pkg.name,
          packageStyle: cart.catering.packageStyle || 'plated',
          pricePerPerson,
        };
      } else {
        catering = { total: 0, baseCatering: 0, sidesCount: 0, sidesCost: 0, appetizersCount: 0, appetizersCost: 0, dessertCost: 0, avgProteinPrice: 0 };
      }
    } else if (!cart.catering?.protein1) {
      catering = { total: 0, baseCatering: 0, sidesCount: 0, sidesCost: 0, appetizersCount: 0, appetizersCost: 0, dessertCost: 0, avgProteinPrice: 0 };
    } else {
      catering = this.calculateCateringTotal(
        cart.guestCount,
        cart.catering.protein1,
        cart.catering.protein2,
        cart.catering.sidesQty || 0,
        cart.catering.appetizersQty || 0,
        cart.catering.serviceStyle || 'buffet',
        cart.catering.dessert || false
      );
    }

    // === BEVERAGES ===
    const beverageTotal = this.calculateBeverageTotal(
      cart.guestCount,
      cart.beverages.package
    );

    // === SERVICE FEE ===
    // The weekday outside catering fee is a flat $1,000. Service fee applies to food and bar service.
    const outsideCatering = cart.catering?.protein1 === "outside";
    const cateredFood = outsideCatering ? 0 : catering.total;
    const serviceFee = this.calculateServiceFee(cateredFood, beverageTotal);

    // === ADD-ONS ===
    const floralCost = cart.addOns.floral 
      ? WEDDING_PRICING_CONFIG.addOns.floral.packages.find(p => p.id === cart.addOns.floral)?.price || 0
      : 0;

    const photographyCost = cart.addOns.photography
      ? WEDDING_PRICING_CONFIG.addOns.services.photography.price
      : 0;
    const djCost = cart.addOns.dj ? WEDDING_PRICING_CONFIG.addOns.services.dj.price : 0;

    const plannerCost = cart.addOns.weddingPlanner
      ? WEDDING_PRICING_CONFIG.addOns.services.weddingPlanner.price
      : 0;

    // === TAX CALCULATION ===
    // Only food & beverage (including service fee) are taxable; all add-ons are tax-free
    const taxableSubtotal =
      cateredFood +
      beverageTotal +
      serviceFee;

    const nonTaxableSubtotal = venueCost + floralCost + djCost + photographyCost + plannerCost + (outsideCatering ? catering.total : 0);

    const salesTaxAmount = WeddingPricingHelpers.roundMoney(taxableSubtotal * this.taxRate);

    // === GRAND TOTAL ===
    const subtotalWithTax = taxableSubtotal + nonTaxableSubtotal + salesTaxAmount;
    const grandTotal = WeddingPricingHelpers.roundMoney(subtotalWithTax);

    // === RETURN COMPLETE BREAKDOWN ===
    return {
      venue: {
        type: cart.venue.type,
        typeName: WEDDING_PRICING_CONFIG.venue.options[cart.venue.type]?.name,
        date: cart.venue.date,
        hours: cart.venue.hours,
        season: WeddingPricingHelpers.getSeasonForDate(cart.venue.date),
        cost: venueCost,
        taxable: true
      },

      catering: {
        guestCount: cart.guestCount,
        mode: cart.catering?.mode || 'custom',
        packageMode: catering.packageMode || false,
        packageId: catering.packageId || null,
        packageName: catering.packageName || null,
        packageStyle: catering.packageStyle || null,
        pricePerPerson: catering.pricePerPerson || catering.avgProteinPrice || 0,
        protein1: cart.catering.protein1,
        protein2: cart.catering.protein2,
        protein1Name: WEDDING_PRICING_CONFIG.catering.proteins.find(p => p.id === cart.catering.protein1)?.name,
        protein2Name: WEDDING_PRICING_CONFIG.catering.proteins.find(p => p.id === cart.catering.protein2)?.name,
        protein1Price: WEDDING_PRICING_CONFIG.catering.proteins.find(p => p.id === cart.catering.protein1)?.pricePerPerson,
        protein2Price: WEDDING_PRICING_CONFIG.catering.proteins.find(p => p.id === cart.catering.protein2)?.pricePerPerson,
        avgProteinPrice: catering.avgProteinPrice,
        baseCost: catering.baseCatering,
        sides: {
          count: catering.sidesCount,
          cost: catering.sidesCost
        },
        appetizers: {
          count: catering.appetizersCount,
          cost: catering.appetizersCost
        },
        dessert: !!cart.catering.dessert,
        dessertCost: catering.dessertCost || 0,
        total: catering.total,
        includesSaladAndDessert: true,
        taxable: true
      },

      beverages: {
        package: cart.beverages.package,
        packageName: WEDDING_PRICING_CONFIG.beverages.packages.find(p => p.id === cart.beverages.package)?.name,
        pricePerPerson: cart.beverages.package 
          ? WEDDING_PRICING_CONFIG.beverages.packages.find(p => p.id === cart.beverages.package)?.pricePerPerson
          : 0,
        total: beverageTotal,
        taxable: true
      },

      serviceFee: {
        rate: '25%',
        appliedTo: cateredFood + beverageTotal,
        amount: serviceFee,
        taxable: true
      },

      addOns: {
        floral: {
          package: cart.addOns.floral,
          packageName: cart.addOns.floral 
            ? WEDDING_PRICING_CONFIG.addOns.floral.packages.find(p => p.id === cart.addOns.floral)?.name
            : null,
          cost: floralCost,
          taxable: false
        },
        photography: {
          selected: cart.addOns.photography,
          cost: photographyCost,
          taxable: false
        },
        weddingPlanner: {
          selected: cart.addOns.weddingPlanner,
          cost: plannerCost,
          taxable: false
        },
        dj: {
          selected: cart.addOns.dj,
          cost: djCost,
          taxable: false
        },
        total: floralCost + photographyCost + plannerCost + djCost
      },

      tax: {
        taxableSubtotal,
        nonTaxableSubtotal,
        rate: this.taxRate,
        ratePercent: (this.taxRate * 100).toFixed(3) + '%',
        jurisdiction: this.venueCity,
        amount: salesTaxAmount
      },

      totals: {
        venueTotal: venueCost,
        foodBeverageSubtotal: catering.total + beverageTotal,
        foodBeverageWithFee: catering.total + beverageTotal + serviceFee,
        addOnsSubtotal: floralCost + photographyCost + plannerCost + djCost,
        taxableSubtotal,
        nonTaxableSubtotal,
        salesTax: salesTaxAmount,
        subtotalWithTax,
        grandTotal
      },

      // Formatted for display
      formatted: {
        venue: WeddingPricingHelpers.formatCurrency(venueCost),
        catering: WeddingPricingHelpers.formatCurrency(catering.total),
        beverages: WeddingPricingHelpers.formatCurrency(beverageTotal),
        serviceFee: WeddingPricingHelpers.formatCurrency(serviceFee),
        addOns: WeddingPricingHelpers.formatCurrency(floralCost + photographyCost + plannerCost + djCost),
        salesTax: WeddingPricingHelpers.formatCurrency(salesTaxAmount),
        grandTotal: WeddingPricingHelpers.formatCurrency(grandTotal)
      }
    };
  }

  /**
   * Generate itemized breakdown for display
   */
  generateItemizedBreakdown(quote) {
    const items = [];

    // Venue
    const dayTier = WeddingPricingHelpers.getDayTier(quote.venue.date);
    const rateLabel = (dayTier === 'saturday' || dayTier === 'sunday') ? 'Weekend' : 'Weekday';
    items.push({
      category: 'Venue Rental',
      description: `${quote.venue.typeName} — ${rateLabel}`,
      amount: quote.venue.cost,
      taxable: true,
      formatted: WeddingPricingHelpers.formatCurrency(quote.venue.cost)
    });

    // Catering base
    if (quote.catering.packageMode) {
      items.push({
        category: 'Catering',
        description: `${quote.catering.packageName} Package (${quote.catering.packageStyle === 'familyStyle' ? 'Family Style' : 'Plated'})`,
        subdescription: `$${quote.catering.pricePerPerson}/person × ${quote.catering.guestCount} guests`,
        amount: quote.catering.baseCost,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.catering.baseCost)
      });
    } else {
      items.push({
        category: 'Catering',
        description: `${quote.catering.protein1Name} ($${quote.catering.protein1Price}) + ${quote.catering.protein2Name} ($${quote.catering.protein2Price})`,
        subdescription: `Average $${quote.catering.avgProteinPrice}/person × ${quote.catering.guestCount} guests (includes salad)`,
        amount: quote.catering.baseCost,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.catering.baseCost)
      });
    }

    // Sides
    if (quote.catering.sides.count > 0) {
      const sideRate = WEDDING_PRICING_CONFIG.catering.sides?.pricePerPerson || 6;
      items.push({
        category: 'Additional Sides',
        description: `${quote.catering.sides.count} side dish${quote.catering.sides.count !== 1 ? 'es' : ''} × $${sideRate}/person × ${quote.catering.guestCount} guests`,
        amount: quote.catering.sides.cost,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.catering.sides.cost)
      });
    }

    // Appetizers
    if (quote.catering.appetizers.count > 0) {
      const appRate = WEDDING_PRICING_CONFIG.catering.appetizers?.pricePerPerson || 5;
      items.push({
        category: 'Passed Appetizers',
        description: `${quote.catering.appetizers.count} passed appetizer${quote.catering.appetizers.count !== 1 ? 's' : ''} × $${appRate}/person × ${quote.catering.guestCount} guests`,
        amount: quote.catering.appetizers.cost,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.catering.appetizers.cost)
      });
    }

    // Dessert
    if (quote.catering.dessert && quote.catering.dessertCost > 0) {
      const dessertRate = WEDDING_PRICING_CONFIG.catering.dessert?.pricePerPerson || 10;
      items.push({
        category: 'Dessert Course',
        description: `$${dessertRate}/person × ${quote.catering.guestCount} guests`,
        amount: quote.catering.dessertCost,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.catering.dessertCost)
      });
    }

    // Beverages
    if (quote.beverages.total > 0) {
      items.push({
        category: 'Beverages',
        description: `${quote.beverages.packageName} - $${quote.beverages.pricePerPerson}/person × ${quote.catering.guestCount} guests`,
        amount: quote.beverages.total,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.beverages.total)
      });
    }

    // Service Fee
    if (quote.serviceFee.amount > 0) {
      items.push({
        category: 'Service Fee',
        description: `25% on food & beverage ($${WeddingPricingHelpers.formatCurrency(quote.serviceFee.appliedTo)})`,
        amount: quote.serviceFee.amount,
        taxable: true,
        formatted: WeddingPricingHelpers.formatCurrency(quote.serviceFee.amount)
      });
    }

    // Floral
    if (quote.addOns.floral.cost > 0) {
      items.push({
        category: 'Floral Package',
        description: quote.addOns.floral.packageName,
        amount: quote.addOns.floral.cost,
        taxable: false,
        formatted: WeddingPricingHelpers.formatCurrency(quote.addOns.floral.cost)
      });
    }

    // Photography
    if (quote.addOns.photography.selected) {
      items.push({
        category: 'Photography',
        description: 'Professional photography service (tax-exempt)',
        amount: quote.addOns.photography.cost,
        taxable: false,
        formatted: WeddingPricingHelpers.formatCurrency(quote.addOns.photography.cost)
      });
    }

    // Wedding Planner
    if (quote.addOns.weddingPlanner.selected) {
      items.push({
        category: 'Wedding Planning',
        description: quote.addOns.weddingPlanner.isFree 
          ? 'Day-of coordination (FREE with Full Package)' 
          : 'Day-of coordination (tax-exempt)',
        amount: quote.addOns.weddingPlanner.cost,
        taxable: false,
        isFree: quote.addOns.weddingPlanner.isFree,
        formatted: quote.addOns.weddingPlanner.isFree 
          ? 'FREE' 
          : WeddingPricingHelpers.formatCurrency(quote.addOns.weddingPlanner.cost)
      });
    }

    // DJ
    if (quote.addOns.dj.selected) {
      items.push({
        category: 'DJ Service',
        description: 'Professional DJ and sound system',
        amount: quote.addOns.dj.cost,
        taxable: false,
        formatted: WeddingPricingHelpers.formatCurrency(quote.addOns.dj.cost)
      });
    }

    return items;
  }

  /**
   * Validate cart before calculation
   */
  validateCart(cart) {
    const errors = [];

    // Validate date
    if (!cart.venue.date) {
      errors.push('Please select a wedding date');
    }

    // Validate guest count
    const guestConstraints = WEDDING_PRICING_CONFIG.constraints.guestCount;
    if (!cart.guestCount || cart.guestCount < guestConstraints.minimum) {
      errors.push(`Guest count must be at least ${guestConstraints.minimum}`);
    }
    if (cart.guestCount > guestConstraints.maximum) {
      errors.push(`Guest count cannot exceed ${guestConstraints.maximum}`);
    }

    // Validate venue selection
    if (!cart.venue.type) {
      errors.push('Please select a venue option');
    }

    // Catering is optional. If in-house catering is chosen, 1 or 2 proteins are required.
    if (cart.catering?.protein1 && cart.catering.protein1 !== 'outside' && cart.catering.protein2 === cart.catering.protein1) {
      errors.push('Choose two different proteins, or only one.');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get pricing summary for display
   */
  getPricingSummary(quote) {
    return {
      venue: quote.totals.venueTotal,
      catering: quote.catering.total,
      beverages: quote.beverages.total,
      serviceFee: quote.serviceFee.amount,
      addOns: quote.addOns.total,
      subtotal: quote.totals.taxableSubtotal + quote.totals.nonTaxableSubtotal,
      salesTax: quote.totals.salesTax,
      total: quote.totals.grandTotal,
      formatted: {
        venue: WeddingPricingHelpers.formatCurrency(quote.totals.venueTotal),
        catering: WeddingPricingHelpers.formatCurrency(quote.catering.total),
        beverages: WeddingPricingHelpers.formatCurrency(quote.beverages.total),
        serviceFee: WeddingPricingHelpers.formatCurrency(quote.serviceFee.amount),
        addOns: WeddingPricingHelpers.formatCurrency(quote.addOns.total),
        subtotal: WeddingPricingHelpers.formatCurrency(quote.totals.taxableSubtotal + quote.totals.nonTaxableSubtotal),
        salesTax: WeddingPricingHelpers.formatCurrency(quote.totals.salesTax),
        total: WeddingPricingHelpers.formatCurrency(quote.totals.grandTotal)
      }
    };
  }
}

// Make available globally
if (typeof window !== 'undefined') {
  window.WeddingCalculator = WeddingCalculator;
}
