import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Banner } from './entities/banner.entity';
import { Category } from './entities/category.entity';
import { MedicalEvent } from './entities/event.entity';
import { PurchaseOrder } from './entities/order.entity';
import { Product } from './entities/product.entity';
import { Quotation } from './entities/quotation.entity';
import { Requirement, RequirementStatus } from './entities/requirement.entity';

@Injectable()
export class DashboardSeedService implements OnModuleInit {
  private readonly logger = new Logger(DashboardSeedService.name);

  constructor(
    @InjectRepository(Banner) private readonly bannersRepo: Repository<Banner>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Product)
    private readonly productsRepo: Repository<Product>,
    @InjectRepository(MedicalEvent)
    private readonly eventsRepo: Repository<MedicalEvent>,
    @InjectRepository(Requirement)
    private readonly requirementsRepo: Repository<Requirement>,
    @InjectRepository(Quotation)
    private readonly quotationsRepo: Repository<Quotation>,
    @InjectRepository(PurchaseOrder)
    private readonly ordersRepo: Repository<PurchaseOrder>,
  ) {}

  async onModuleInit() {
    await Promise.all([
      this.seedBanners(),
      this.seedCategories(),
      this.seedProducts(),
      this.seedEvents(),
      this.seedRequirementsAndQuotes(),
      this.seedOrders(),
    ]);
  }

  private async seedBanners() {
    if ((await this.bannersRepo.count()) > 0) return;
    await this.bannersRepo.save([
      this.bannersRepo.create({
        id: 'ban_1',
        title: 'Medical Equipment\nProcurement',
        subtitle: 'NABH & ISO certified devices',
        buttonText: 'Explore Now',
        targetTab: 'marketplace',
        imageUrl:
          'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=800&auto=format&fit=crop&q=80',
        gradientColors: ['#0F172A', '#0D9488'],
        buttonColor: '#F59E0B',
        buttonTextColor: '#0F172A',
        sortOrder: 1,
      }),
      this.bannersRepo.create({
        id: 'ban_2',
        title: 'Direct OEM Quotes\nSave up to 30%',
        subtitle: 'Direct bidding from certified OEMs',
        buttonText: 'Request Quotes',
        targetTab: 'requirements',
        imageUrl:
          'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=800&auto=format&fit=crop&q=80',
        gradientColors: ['#1E3A8A', '#0284C7'],
        buttonColor: '#FFFFFF',
        buttonTextColor: '#1E3A8A',
        sortOrder: 2,
      }),
    ]);
    this.logger.log('Seeded hero banners.');
  }

  private async seedCategories() {
    const defaults = [
      {
        id: 'cat_diagnostic',
        name: 'Diagnostic Equipment',
        description: 'ECG machines, multipara monitors & diagnostic stations',
        itemCount: 64,
        imageUrl:
          'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'ECG Machines (12-Lead)',
          'Multipara Monitors',
          'Diagnostic Ultrasound',
        ],
        sortOrder: 1,
      },
      {
        id: 'cat_imaging',
        name: 'Imaging & Radiology',
        description: 'CT scanners, C-Arm systems & digital X-ray',
        itemCount: 38,
        imageUrl:
          'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800&auto=format&fit=crop&q=80',
        subcategories: ['CT Scanners', 'C-Arm Systems', 'Digital X-Ray'],
        sortOrder: 2,
      },
      {
        id: 'cat_surgical',
        name: 'Surgical Instruments',
        description:
          'Titanium surgical sets, electrosurgery units & laparoscopy',
        itemCount: 128,
        imageUrl:
          'https://images.unsplash.com/photo-1551076805-e1869033e561?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Laparoscopy Sets',
          'Electrosurgical Units',
          'Sterile Forceps',
        ],
        sortOrder: 3,
      },
      {
        id: 'cat_icu',
        name: 'ICU & Critical Care',
        description: 'Ventilators, infusion pumps & patient monitoring suites',
        itemCount: 52,
        imageUrl:
          'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'ICU Ventilators',
          'Syringe & Infusion Pumps',
          'Defibrillators',
        ],
        sortOrder: 4,
      },
      {
        id: 'cat_laboratory',
        name: 'Laboratory & Pathology',
        description:
          'Automated analyzers, centrifuges, incubators & microscopes',
        itemCount: 94,
        imageUrl:
          'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Hematology Analyzers',
          'Biochemistry Analyzers',
          'Centrifuges & Microscopes',
        ],
        sortOrder: 5,
      },
      {
        id: 'cat_dental',
        name: 'Dental & Ophthalmology',
        description:
          'Dental chairs, ophthalmic slit lamps, OCT & class-B autoclaves',
        itemCount: 46,
        imageUrl:
          'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Dental Chairs & Units',
          'Ophthalmic Slit Lamps',
          'Class-B Autoclaves',
        ],
        sortOrder: 6,
      },
      {
        id: 'cat_hospital_furniture',
        name: 'Hospital Furniture & Beds',
        description:
          'Motorized ICU beds, hydraulic OT tables & emergency crash carts',
        itemCount: 78,
        imageUrl:
          'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'ICU Motorized Beds',
          'OT Surgical Tables',
          'Crash Carts & Trolleys',
        ],
        sortOrder: 7,
      },
      {
        id: 'cat_consumables',
        name: 'Medical Consumables & PPE',
        description:
          'Sterile surgical kits, IV cannulas, syringes & diagnostic reagents',
        itemCount: 215,
        imageUrl:
          'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Sterile Gloves & Drapes',
          'IV Cannulas & Syringes',
          'Diagnostic Reagents',
          'Surgical Sutures & Meshes',
        ],
        sortOrder: 8,
      },
      {
        id: 'cat_cardiology',
        name: 'Cardiology & Cath Lab',
        description:
          'Angiography suites, stress test systems, Holter monitors & cardiac care',
        itemCount: 34,
        imageUrl:
          'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Cath Lab Angiography',
          'TMT & Stress Test Systems',
          'Holter Monitors',
          'Pacemakers & Defibrillators',
        ],
        sortOrder: 9,
      },
      {
        id: 'cat_sterilization',
        name: 'Sterilization & CSSD',
        description:
          'Horizontal steam autoclaves, ETO/plasma sterilizers & ultrasonic cleaners',
        itemCount: 41,
        imageUrl:
          'https://images.unsplash.com/photo-1583912267550-d974311a9a6e?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Horizontal Autoclaves',
          'ETO & Plasma Sterilizers',
          'Ultrasonic Instrument Cleaners',
          'CSSD Sealing & Packaging',
        ],
        sortOrder: 10,
      },
      {
        id: 'cat_neonatal',
        name: 'Neonatal & Pediatrics (NICU)',
        description:
          'Infant incubators, radiant warmers, phototherapy & bubble CPAP units',
        itemCount: 29,
        imageUrl:
          'https://images.unsplash.com/photo-1584515933487-779824d29309?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Neonatal Incubators',
          'Infant Radiant Warmers',
          'LED Phototherapy Units',
          'Bubble CPAP Systems',
        ],
        sortOrder: 11,
      },
      {
        id: 'cat_rehab',
        name: 'Physiotherapy & Rehab',
        description:
          'Electrotherapy, ultrasound therapy, traction systems & patient mobility',
        itemCount: 63,
        imageUrl:
          'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&auto=format&fit=crop&q=80',
        subcategories: [
          'Ultrasound Therapy Units',
          'TENS & IFT Electrotherapy',
          'Cervical & Lumbar Traction',
          'Motorized Wheelchairs & Aids',
        ],
        sortOrder: 12,
      },
    ];

    let created = 0;
    for (const item of defaults) {
      const exists = await this.categoriesRepo.findOne({
        where: { id: item.id },
      });
      if (!exists) {
        await this.categoriesRepo.save(this.categoriesRepo.create(item));
        created++;
      }
    }
    if (created > 0) {
      this.logger.log(`Seeded ${created} medical categories.`);
    }
  }

  private async seedProducts() {
    if ((await this.productsRepo.count()) > 0) return;
    await this.productsRepo.save([
      this.productsRepo.create({
        id: 'prod_mindray_resona7',
        sku: 'MED-US-001',
        name: 'Mindray Resona 7 Ultrasound System',
        categoryId: 'cat_diagnostic',
        categoryName: 'Diagnostic Equipment',
        brand: 'Mindray',
        description:
          'Premium ultrasound system with Zone Sonography Technology (ZST+) providing crystal clear image quality.',
        price: 2800000.0,
        unit: 'Complete System',
        stockQuantity: 3,
        minOrderQuantity: 1,
        rating: 4.9,
        reviewCount: 38,
        isSterile: false,
        vendorId: 'vendor_202',
        vendor: 'Apex MedTech Solutions Ltd.',
        location: 'New Delhi, India',
        isQuoteOnly: true,
        isTrending: true,
        certifications: ['ISO 13485', 'CE Marked', 'CDSCO Class C'],
        imageUrl:
          'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
        specifications: {
          Display: '21.5-inch High-Resolution LED',
          Probes: 'Convex, Linear & Phased Array',
          Doppler: 'Color & Power Doppler',
        },
        bulkTiers: [
          { minQuantity: 1, pricePerUnit: 2800000.0, discountPercent: 0.0 },
          { minQuantity: 2, pricePerUnit: 2650000.0, discountPercent: 5.3 },
        ],
      }),
      this.productsRepo.create({
        id: 'prod_siemens_somatom',
        sku: 'MED-IMG-001',
        name: 'Siemens SOMATOM go.Now 32-Slice CT Scanner',
        categoryId: 'cat_imaging',
        categoryName: 'Imaging & Radiology',
        brand: 'Siemens Healthineers',
        description:
          '32-slice low-dose CT scanner equipped with Stellar detector and CARE Dose4D for high patient throughput.',
        price: 14500000.0,
        unit: 'Complete System',
        stockQuantity: 2,
        minOrderQuantity: 1,
        rating: 4.95,
        reviewCount: 42,
        isSterile: false,
        vendorId: 'vendor_202',
        vendor: 'Apex MedTech Solutions Ltd.',
        location: 'New Delhi, India',
        isQuoteOnly: true,
        isTrending: true,
        certifications: ['AERB Approved', 'ISO 13485', 'CE Marked'],
        imageUrl:
          'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800&auto=format&fit=crop&q=80',
        specifications: {
          Slices: '32 Slices',
          Detector: 'Stellar Detector',
          'Gantry Bore': '70 cm',
          'Reconstruction Speed': 'Up to 20 images/s',
        },
        bulkTiers: [
          { minQuantity: 1, pricePerUnit: 14500000.0, discountPercent: 0.0 },
        ],
      }),
      this.productsRepo.create({
        id: 'prod_philips_mx450',
        sku: 'MED-ICU-004',
        name: 'Philips IntelliVue MX450 Multipara Patient Monitor',
        categoryId: 'cat_icu',
        categoryName: 'ICU & Critical Care',
        brand: 'Philips Healthcare',
        description:
          '12-inch touchscreen multiparameter ICU patient monitor with integrated SpO2, NIBP, 5-lead ECG, and central station telemetry.',
        price: 185000.0,
        unit: 'Unit',
        stockQuantity: 24,
        minOrderQuantity: 2,
        rating: 4.85,
        reviewCount: 61,
        isSterile: false,
        vendorId: 'vendor_204',
        vendor: 'BioHealth Instruments Corp.',
        location: 'Bengaluru, India',
        isQuoteOnly: false,
        isTrending: true,
        certifications: ['ISO 13485:2016', 'CDSCO Class C/D', 'CE Marked'],
        imageUrl:
          'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=800&auto=format&fit=crop&q=80',
        specifications: {
          Screen: '12-inch Color Capacitive Touch',
          Parameters: 'ECG, SpO2, NIBP, Resp, Dual Temp',
          Battery: 'Up to 5 Hours Lithium-Ion',
        },
        bulkTiers: [
          { minQuantity: 2, pricePerUnit: 185000.0, discountPercent: 0.0 },
          { minQuantity: 10, pricePerUnit: 170000.0, discountPercent: 8.1 },
        ],
      }),
      this.productsRepo.create({
        id: 'prod_stryker_lapset',
        sku: 'MED-SUR-012',
        name: 'Stryker 4K Laparoscopy Surgical Instrument Set',
        categoryId: 'cat_surgical',
        categoryName: 'Surgical Instruments',
        brand: 'Stryker',
        description:
          'Complete autoclavable titanium laparoscopic surgical kit designed for minimally invasive general and gynecological procedures.',
        price: 420000.0,
        unit: 'Complete Set',
        stockQuantity: 12,
        minOrderQuantity: 1,
        rating: 4.8,
        reviewCount: 29,
        isSterile: true,
        vendorId: 'vendor_202',
        vendor: 'Apex MedTech Solutions Ltd.',
        location: 'New Delhi, India',
        isQuoteOnly: false,
        isTrending: false,
        certifications: ['ISO 13485', 'FDA Cleared', 'CE Certified'],
        imageUrl:
          'https://images.unsplash.com/photo-1551076805-e1869033e561?w=800&auto=format&fit=crop&q=80',
        specifications: {
          Material: 'Medical Grade Titanium',
          Sterilization: 'Autoclavable at 134°C',
          Pieces: '28 Precision Instruments',
        },
        bulkTiers: [
          { minQuantity: 1, pricePerUnit: 420000.0, discountPercent: 0.0 },
          { minQuantity: 5, pricePerUnit: 395000.0, discountPercent: 6.0 },
        ],
      }),
    ]);
    this.logger.log('Seeded medical products.');
  }

  private async seedEvents() {
    if ((await this.eventsRepo.count()) > 0) return;
    await this.eventsRepo.save([
      this.eventsRepo.create({
        id: 'evt_medtech_expo_2026',
        title: 'India MedTech Expo 2026',
        theme: 'Next-Gen Medical Devices & AI Diagnostics',
        dateDay: '18-20',
        dateMonth: 'MAR',
        location: 'Pragati Maidan, New Delhi',
        timing: '09:30 AM - 06:00 PM IST',
        attendees: '15,000+ Healthcare Leaders',
        imageUrl:
          'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
        isFreePass: true,
        registrationUrl: 'https://medtechexpo.in/register',
      }),
      this.eventsRepo.create({
        id: 'evt_hospital_infra_2026',
        title: 'Asia Hospital Procurement Summit',
        theme: 'Smart ICU & Digital Radiology Infrastructure',
        dateDay: '08-10',
        dateMonth: 'APR',
        location: 'BIEC, Bengaluru',
        timing: '10:00 AM - 05:30 PM IST',
        attendees: '8,500+ Hospital Directors & OEMs',
        imageUrl:
          'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?w=800&auto=format&fit=crop&q=80',
        isFreePass: true,
        registrationUrl: 'https://medtechexpo.in/summit',
      }),
    ]);
    this.logger.log('Seeded medical events.');
  }

  private async seedRequirementsAndQuotes() {
    if ((await this.requirementsRepo.count()) === 0) {
      const now = Date.now();
      await this.requirementsRepo.save([
        this.requirementsRepo.create({
          id: 'rfq_001',
          rfqNumber: 'RFQ #1',
          title: 'Mindray Resona 7 Color Doppler Ultrasound System',
          buyerId: 'buyer_101',
          buyerName: 'Dr. Rajesh Sharma',
          hospitalName: 'Metro General Multi-Specialty Hospital',
          location: 'New Delhi, Delhi',
          isNabhVerified: true,
          categoryId: 'cat_diagnostic',
          quantity: 2,
          unit: 'Units',
          targetBudget: 2800000.0,
          deliveryTargetDate: new Date(now + 13 * 86400 * 1000),
          specifications:
            'Must include 1-8MHz Convex Probe, 3-11MHz Linear Probe, and DICOM 3.0 cardiology software pack.',
          attachmentUrl: null,
          isUrgent: false,
          status: RequirementStatus.OPEN,
        }),
        this.requirementsRepo.create({
          id: 'rfq_002',
          rfqNumber: 'RFQ #2',
          title: 'Multipara ICU Patient Monitors (5-Para)',
          buyerId: 'buyer_101',
          buyerName: 'Dr. Rajesh Sharma',
          hospitalName: 'Fortis Escorts Heart Institute',
          location: 'Okhla, New Delhi',
          isNabhVerified: true,
          categoryId: 'cat_icu',
          quantity: 8,
          unit: 'Units',
          targetBudget: 640000.0,
          deliveryTargetDate: new Date(now + 21 * 86400 * 1000),
          specifications:
            '12.1-inch color touchscreen, SpO2, NIBP, 3/5-lead ECG, Dual Temp, Arrhythmia analysis with Central Station Connectivity.',
          attachmentUrl: null,
          isUrgent: true,
          status: RequirementStatus.OPEN,
        }),
        this.requirementsRepo.create({
          id: 'rfq_003',
          rfqNumber: 'RFQ #3',
          title: 'High-Frequency Mobile C-Arm Imaging System',
          buyerId: 'buyer_103',
          buyerName: 'Dr. Meera Iyer',
          hospitalName: 'City Specialty Hospital',
          location: 'Bengaluru, Karnataka',
          isNabhVerified: true,
          categoryId: 'cat_imaging',
          quantity: 1,
          unit: 'System',
          targetBudget: 3200000.0,
          deliveryTargetDate: new Date(now + 18 * 86400 * 1000),
          specifications:
            '9-inch Image Intensifier, 3.5kW generator, dual 19-inch medical monitors, AERB certified.',
          attachmentUrl: null,
          isUrgent: false,
          status: RequirementStatus.OPEN,
        }),
      ]);
      this.logger.log('Seeded hospital requirements (RFQs).');
    }

    if ((await this.quotationsRepo.count()) === 0) {
      await this.quotationsRepo.save([
        this.quotationsRepo.create({
          id: 'quote_101',
          requirementId: 'rfq_002',
          vendorId: 'vendor_202',
          unitPrice: 75000.0,
          totalPrice: 600000.0,
          deliveryDays: 7,
          status: 'pending',
        }),
        this.quotationsRepo.create({
          id: 'quote_102',
          requirementId: 'rfq_003',
          vendorId: 'vendor_202',
          unitPrice: 3050000.0,
          totalPrice: 3050000.0,
          deliveryDays: 14,
          status: 'pending',
        }),
      ]);
      this.logger.log('Seeded vendor quotations.');
    }
  }

  private async seedOrders() {
    if ((await this.ordersRepo.count()) > 0) return;
    await this.ordersRepo.save([
      this.ordersRepo.create({
        id: 'po_2026_014',
        orderNumber: 'PO-2026-014',
        buyerId: 'buyer_101',
        vendorId: 'vendor_202',
        hospitalName: 'Max Care Super-Specialty Hospital',
        productName: 'Siemens SOMATOM go.Now CT Scanner',
        status: 'awaiting_vendor_confirmation',
        statusDisplay: 'Action Required: Acknowledge Purchase Order',
        totalAmount: 14500000.0,
        isActionable: true,
      }),
    ]);
    this.logger.log('Seeded purchase orders.');
  }
}
