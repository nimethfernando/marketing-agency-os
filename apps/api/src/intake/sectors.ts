import { OfferingType, Sector, TaskType } from '@prisma/client';

/**
 * Adaptive intake definitions.
 *
 * A project's intake form = CORE sections (every project)
 *                         + sector sections (based on Project.sector)
 *                         + customer-model sections (B2B / B2C context, based on Project.customerModels)
 *
 * Offerings get sector-specific attribute fields, and new projects can be seeded with
 * sector-specific starter tasks. Add a sector by adding an entry to SECTORS (and the enum).
 */

export const INTAKE_VERSION = 1;

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'boolean'
  | 'date'
  | 'url'
  | 'list';

export interface IntakeField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  help?: string;
  placeholder?: string;
}

export interface IntakeSection {
  key: string;
  title: string;
  description?: string;
  origin: 'core' | 'sector' | 'customer-model';
  fields: IntakeField[];
}

export interface StarterTask {
  title: string;
  type: TaskType;
}

export interface SectorDefinition {
  key: Sector;
  label: string;
  description: string;
  examples: string[];
  defaultOfferingType: OfferingType;
  suggestedOfferingTypes: OfferingType[];
  suggestedChannels: string[];
  notices: string[];
  sections: Omit<IntakeSection, 'origin'>[];
  offeringFields: IntakeField[];
  starterTasks: StarterTask[];
}

export const CUSTOMER_MODELS = ['B2B', 'B2C', 'B2B2C', 'D2C', 'B2G', 'C2C'] as const;
export type CustomerModel = (typeof CUSTOMER_MODELS)[number];

export const CHANNELS = [
  'Website',
  'SEO',
  'Blog',
  'Google Ads',
  'Meta Ads',
  'Instagram',
  'Facebook',
  'TikTok',
  'YouTube',
  'LinkedIn',
  'X (Twitter)',
  'Pinterest',
  'Telegram',
  'WhatsApp Channels',
  'Discord',
  'Reddit',
  'Email',
  'SMS',
  'Medium',
  'Substack',
  'Marketplaces',
  'Influencers / KOLs',
  'PR / Media',
  'Events',
  'Trade shows',
  'Partnerships',
  'Affiliates',
  'Outbound sales',
  'Retail / In-store',
  'Google Business Profile',
  'Offline / Print',
];

// ---------------------------------------------------------------------------
// Core sections (every project)
// ---------------------------------------------------------------------------

export const CORE_SECTIONS: Omit<IntakeSection, 'origin'>[] = [
  {
    key: 'business',
    title: 'Business & model',
    description: 'How the business works and where this project operates.',
    fields: [
      { key: 'businessModelSummary', label: 'How does this business make money?', type: 'textarea', required: true },
      { key: 'revenueStreams', label: 'Revenue streams', type: 'list', placeholder: 'e.g. Product sales' },
      { key: 'geographies', label: 'Markets / geographies in scope', type: 'list', required: true },
      { key: 'currentChallenges', label: 'Current challenges', type: 'textarea' },
    ],
  },
  {
    key: 'goals',
    title: 'Goals, constraints & success',
    fields: [
      { key: 'primaryGoals', label: 'Primary goals for this project', type: 'list', required: true },
      { key: 'successMeasures', label: 'How will success be measured (KPIs)?', type: 'list', required: true },
      { key: 'timeline', label: 'Key dates / deadlines', type: 'text' },
      {
        key: 'budgetRange',
        label: 'Indicative monthly budget (USD equivalent)',
        type: 'select',
        options: ['Not known yet', 'Under 2k', '2k – 10k', '10k – 50k', '50k – 200k', '200k+'],
      },
      { key: 'constraints', label: 'Constraints (legal, brand, resources, technical)', type: 'textarea' },
    ],
  },
  {
    key: 'customers',
    title: 'Customers & decision process',
    fields: [
      { key: 'targetCustomers', label: 'Who are the target customers?', type: 'textarea', required: true },
      { key: 'customerNeeds', label: 'Key customer needs / problems', type: 'list' },
      { key: 'decisionProcess', label: 'How do customers discover, evaluate and buy?', type: 'textarea' },
      { key: 'objections', label: 'Common objections', type: 'list' },
    ],
  },
  {
    key: 'competition',
    title: 'Competitors & alternatives',
    fields: [
      { key: 'competitors', label: 'Direct competitors', type: 'list' },
      { key: 'alternatives', label: 'Substitutes / alternatives (incl. doing nothing)', type: 'list' },
      { key: 'differentiators', label: 'Claimed differentiators', type: 'list' },
    ],
  },
  {
    key: 'assets',
    title: 'Existing research, assets & performance history',
    fields: [
      { key: 'brandMaterials', label: 'Brand guidelines / assets available', type: 'boolean' },
      { key: 'existingResearch', label: 'Existing research or past audit documents', type: 'textarea' },
      { key: 'salesInfo', label: 'Sales information, funnel numbers & revenue context', type: 'textarea' },
      { key: 'customerFeedback', label: 'Customer feedback, support themes & reviews', type: 'textarea' },
      {
        key: 'analyticsAccess',
        label: 'Accounts / analytics the client can give access to',
        type: 'multiselect',
        options: [
          'Google Analytics',
          'Google Search Console',
          'Google Ads',
          'Meta Business Suite',
          'LinkedIn Campaign Manager',
          'TikTok Ads',
          'Ecommerce admin',
          'CRM',
          'Email platform',
          'Sales reports',
          'None yet',
        ],
      },
      { key: 'previousCampaigns', label: 'Previous campaigns and results', type: 'textarea' },
      { key: 'clientContacts', label: 'Client contacts & approvers', type: 'textarea' },
    ],
  },
  {
    key: 'team_access',
    title: 'Team, tools & client-provided data',
    description: 'Who is available on both sides, what tools are active, and what source files were supplied.',
    fields: [
      { key: 'availableTeam', label: 'Available internal & client-side team members', type: 'list', placeholder: 'e.g. Client Marketing Lead (Jane)' },
      { key: 'toolsStack', label: 'Tools, CMS, CRM & marketing stack in use', type: 'list', placeholder: 'e.g. HubSpot, GA4, Webflow' },
      { key: 'clientProvidedData', label: 'Client-provided files, exports & documents received', type: 'list', placeholder: 'e.g. Q3 Sales Export CSV' },
    ],
  },
  {
    key: 'open_questions',
    title: 'Open questions',
    fields: [{ key: 'openQuestions', label: 'Questions that still need answers', type: 'list' }],
  },
];

// ---------------------------------------------------------------------------
// Customer-model sections
// ---------------------------------------------------------------------------

const B2B_SECTION: Omit<IntakeSection, 'origin'> = {
  key: 'b2b',
  title: 'B2B buying context',
  fields: [
    { key: 'icp', label: 'Ideal customer profile (industry, size, region)', type: 'textarea', required: true },
    { key: 'buyingCommittee', label: 'Roles involved in the buying decision', type: 'list' },
    {
      key: 'salesCycle',
      label: 'Typical sales cycle',
      type: 'select',
      options: ['< 1 month', '1 – 3 months', '3 – 6 months', '6 – 12 months', '12+ months'],
    },
    { key: 'averageDealSize', label: 'Average deal size', type: 'number' },
    { key: 'hasSalesTeam', label: 'Has an in-house sales team', type: 'boolean' },
    { key: 'crm', label: 'CRM in use', type: 'text' },
  ],
};

const B2C_SECTION: Omit<IntakeSection, 'origin'> = {
  key: 'b2c',
  title: 'Consumer context',
  fields: [
    { key: 'demographics', label: 'Demographics & psychographics', type: 'textarea', required: true },
    { key: 'motivations', label: 'Buying motivations / emotional drivers', type: 'list' },
    {
      key: 'purchaseFrequency',
      label: 'Purchase frequency',
      type: 'select',
      options: ['One-off', 'Occasional', 'Monthly', 'Weekly or more'],
    },
    { key: 'priceSensitivity', label: 'Price sensitivity', type: 'select', options: ['Low', 'Medium', 'High'] },
  ],
};

const B2B_MODELS: CustomerModel[] = ['B2B', 'B2B2C', 'B2G'];
const B2C_MODELS: CustomerModel[] = ['B2C', 'D2C', 'B2B2C', 'C2C'];

// ---------------------------------------------------------------------------
// Sector definitions
// ---------------------------------------------------------------------------

const COMMON_STARTER_TASKS: StarterTask[] = [
  { title: 'Kick-off call and complete project intake', type: 'RESEARCH' },
  { title: 'Collect brand assets, account access and client data', type: 'ADMIN' },
  { title: 'Confirm goals, baseline metrics and success measures with client', type: 'APPROVAL' },
];

export const SECTORS: SectorDefinition[] = [
  {
    key: 'PHYSICAL_GOODS',
    label: 'Physical / tangible goods',
    description: 'Brands selling physical products through retail, wholesale, distributors or online.',
    examples: ['Consumer brands', 'FMCG', 'Fashion', 'Home goods'],
    defaultOfferingType: 'PHYSICAL_PRODUCT',
    suggestedOfferingTypes: ['PHYSICAL_PRODUCT', 'BUNDLE'],
    suggestedChannels: ['Instagram', 'Meta Ads', 'Retail / In-store', 'Marketplaces', 'Influencers / KOLs', 'Website'],
    notices: [],
    sections: [
      {
        key: 'physical_goods',
        title: 'Product, supply & distribution',
        fields: [
          { key: 'productCategory', label: 'Product category', type: 'text', required: true },
          {
            key: 'salesChannels',
            label: 'Where is it sold?',
            type: 'multiselect',
            required: true,
            options: ['Own website', 'Retail stores', 'Distributors', 'Wholesale', 'Marketplaces', 'Direct sales'],
          },
          {
            key: 'fulfilment',
            label: 'Fulfilment model',
            type: 'select',
            options: ['In-house', '3PL', 'Dropship', 'Distributor-managed', 'Mixed'],
          },
          { key: 'unitEconomics', label: 'Unit economics (cost, price, margin)', type: 'textarea' },
          { key: 'inventoryConstraints', label: 'Stock / supply constraints', type: 'textarea' },
          { key: 'seasonality', label: 'Seasonality', type: 'text' },
        ],
      },
    ],
    offeringFields: [
      { key: 'sku', label: 'SKU / model', type: 'text' },
      { key: 'unitCost', label: 'Unit cost', type: 'number' },
      { key: 'packaging', label: 'Packaging', type: 'text' },
      { key: 'materials', label: 'Materials / specs', type: 'text' },
      { key: 'certifications', label: 'Certifications', type: 'list' },
    ],
    starterTasks: [
      { title: 'Map retail / distribution footprint and shelf presence', type: 'RESEARCH' },
      { title: 'Review packaging and product claims', type: 'RESEARCH' },
    ],
  },
  {
    key: 'ECOMMERCE',
    label: 'Ecommerce / online store',
    description: 'Direct online stores selling products to customers.',
    examples: ['Shopify brands', 'WooCommerce stores', 'D2C brands'],
    defaultOfferingType: 'PHYSICAL_PRODUCT',
    suggestedOfferingTypes: ['PHYSICAL_PRODUCT', 'DIGITAL_PRODUCT', 'BUNDLE', 'SUBSCRIPTION'],
    suggestedChannels: ['Meta Ads', 'Google Ads', 'SEO', 'Email', 'Instagram', 'TikTok', 'Influencers / KOLs'],
    notices: [],
    sections: [
      {
        key: 'ecommerce',
        title: 'Store performance',
        fields: [
          {
            key: 'platform',
            label: 'Store platform',
            type: 'select',
            required: true,
            options: ['Shopify', 'WooCommerce', 'Magento / Adobe Commerce', 'BigCommerce', 'Wix / Squarespace', 'Custom', 'Other'],
          },
          { key: 'storeUrl', label: 'Store URL', type: 'url', required: true },
          { key: 'monthlyOrders', label: 'Monthly orders', type: 'number' },
          { key: 'averageOrderValue', label: 'Average order value', type: 'number' },
          { key: 'conversionRate', label: 'Conversion rate (%)', type: 'number' },
          { key: 'repeatPurchaseRate', label: 'Repeat purchase rate (%)', type: 'number' },
          { key: 'catalogSize', label: 'Number of SKUs', type: 'number' },
          { key: 'shippingRegions', label: 'Shipping regions', type: 'list' },
        ],
      },
    ],
    offeringFields: [
      { key: 'sku', label: 'SKU', type: 'text' },
      { key: 'marginPercent', label: 'Gross margin (%)', type: 'number' },
      { key: 'inventoryStatus', label: 'Inventory status', type: 'select', options: ['In stock', 'Low stock', 'Pre-order', 'Out of stock'] },
      { key: 'bestSeller', label: 'Best seller', type: 'boolean' },
      { key: 'productUrl', label: 'Product page URL', type: 'url' },
    ],
    starterTasks: [
      { title: 'Audit store conversion funnel (product page → checkout)', type: 'RESEARCH' },
      { title: 'Review product feed and catalogue quality', type: 'RESEARCH' },
    ],
  },
  {
    key: 'MARKETPLACE',
    label: 'Marketplace / platform',
    description: 'Two-sided platforms connecting supply and demand.',
    examples: ['Booking platforms', 'Freelance marketplaces', 'B2B exchanges'],
    defaultOfferingType: 'SOFTWARE',
    suggestedOfferingTypes: ['SOFTWARE', 'SERVICE', 'SUBSCRIPTION'],
    suggestedChannels: ['SEO', 'Google Ads', 'Meta Ads', 'Partnerships', 'Email', 'PR / Media'],
    notices: [],
    sections: [
      {
        key: 'marketplace',
        title: 'Marketplace dynamics',
        fields: [
          { key: 'supplySide', label: 'Who is the supply side?', type: 'textarea', required: true },
          { key: 'demandSide', label: 'Who is the demand side?', type: 'textarea', required: true },
          {
            key: 'constrainedSide',
            label: 'Which side is harder to grow right now?',
            type: 'select',
            options: ['Supply', 'Demand', 'Both', 'Neither'],
          },
          { key: 'takeRate', label: 'Take rate / fee model', type: 'text' },
          { key: 'monthlyGmv', label: 'Monthly GMV', type: 'number' },
          { key: 'trustAndSafety', label: 'Trust & safety measures', type: 'textarea' },
        ],
      },
    ],
    offeringFields: [
      { key: 'side', label: 'Offer is for', type: 'select', options: ['Supply side', 'Demand side', 'Both sides'] },
      { key: 'feeModel', label: 'Fee model', type: 'text' },
      { key: 'activeListings', label: 'Active listings', type: 'number' },
    ],
    starterTasks: [
      { title: 'Map supply and demand acquisition loops', type: 'RESEARCH' },
      { title: 'Review onboarding flow for both sides', type: 'RESEARCH' },
    ],
  },
  {
    key: 'DIGITAL_PRODUCT',
    label: 'Digital product',
    description: 'Downloadable or online digital goods and apps.',
    examples: ['Mobile apps', 'Templates', 'E-books', 'Games', 'Digital tools'],
    defaultOfferingType: 'DIGITAL_PRODUCT',
    suggestedOfferingTypes: ['DIGITAL_PRODUCT', 'SOFTWARE', 'SUBSCRIPTION', 'BUNDLE'],
    suggestedChannels: ['SEO', 'YouTube', 'TikTok', 'Reddit', 'Email', 'Affiliates', 'Influencers / KOLs'],
    notices: [],
    sections: [
      {
        key: 'digital_product',
        title: 'Adoption & activation',
        fields: [
          {
            key: 'pricingModel',
            label: 'Pricing model',
            type: 'select',
            required: true,
            options: ['One-time purchase', 'Subscription', 'Freemium', 'Free with ads', 'Pay what you want'],
          },
          { key: 'deliveryPlatform', label: 'Where is it delivered? (App Store, Gumroad, own site…)', type: 'text', required: true },
          { key: 'activationDefinition', label: 'What counts as an activated user?', type: 'text' },
          { key: 'monthlyActiveUsers', label: 'Monthly active users', type: 'number' },
          { key: 'adoptionBarriers', label: 'Known adoption barriers', type: 'list' },
        ],
      },
    ],
    offeringFields: [
      { key: 'format', label: 'Format', type: 'select', options: ['App', 'Template', 'E-book', 'Course file', 'Plugin', 'Game', 'Other'] },
      { key: 'deliveryPlatform', label: 'Delivery platform', type: 'text' },
      { key: 'licensing', label: 'Licensing', type: 'text' },
      { key: 'activationMetric', label: 'Activation metric', type: 'text' },
    ],
    starterTasks: [
      { title: 'Define activation event and review first-use experience', type: 'RESEARCH' },
      { title: 'Review store listing / landing page', type: 'RESEARCH' },
    ],
  },
  {
    key: 'SAAS',
    label: 'SaaS / software',
    description: 'Subscription software sold to businesses or consumers.',
    examples: ['B2B SaaS', 'Productivity apps', 'API products'],
    defaultOfferingType: 'SOFTWARE',
    suggestedOfferingTypes: ['SOFTWARE', 'SUBSCRIPTION', 'SERVICE'],
    suggestedChannels: ['SEO', 'LinkedIn', 'Google Ads', 'Email', 'Partnerships', 'Outbound sales', 'Blog'],
    notices: [],
    sections: [
      {
        key: 'saas',
        title: 'SaaS growth model',
        fields: [
          {
            key: 'salesMotion',
            label: 'Sales motion',
            type: 'select',
            required: true,
            options: ['Self-serve / PLG', 'Sales-led', 'Hybrid'],
          },
          {
            key: 'trialModel',
            label: 'Trial model',
            type: 'select',
            options: ['Free trial', 'Freemium', 'Demo request', 'Paid pilot', 'None'],
          },
          { key: 'mrr', label: 'Current MRR', type: 'number' },
          { key: 'monthlyChurn', label: 'Monthly churn (%)', type: 'number' },
          { key: 'activationEvent', label: 'Activation event', type: 'text', required: true },
          { key: 'keyIntegrations', label: 'Key integrations', type: 'list' },
        ],
      },
    ],
    offeringFields: [
      { key: 'planTiers', label: 'Plan tiers', type: 'list' },
      { key: 'trialDays', label: 'Trial length (days)', type: 'number' },
      { key: 'keyFeatures', label: 'Key features', type: 'list' },
      { key: 'integrations', label: 'Integrations', type: 'list' },
    ],
    starterTasks: [
      { title: 'Map trial-to-paid funnel and activation drop-off', type: 'RESEARCH' },
      { title: 'Review pricing page and plan packaging', type: 'RESEARCH' },
    ],
  },
  {
    key: 'SERVICES',
    label: 'Professional services',
    description: 'Agencies, consultancies, firms and service providers.',
    examples: ['Law firms', 'Consultancies', 'IT services', 'Clinics'],
    defaultOfferingType: 'SERVICE',
    suggestedOfferingTypes: ['SERVICE', 'SUBSCRIPTION', 'BUNDLE'],
    suggestedChannels: ['LinkedIn', 'SEO', 'Google Ads', 'Email', 'Partnerships', 'Events', 'PR / Media'],
    notices: [],
    sections: [
      {
        key: 'services',
        title: 'Service delivery & pipeline',
        fields: [
          { key: 'serviceLines', label: 'Service lines', type: 'list', required: true },
          { key: 'deliveryModel', label: 'Delivery model', type: 'select', options: ['On-site', 'Remote', 'Hybrid'] },
          { key: 'capacity', label: 'Capacity to take on new clients', type: 'textarea', required: true },
          { key: 'averageEngagementValue', label: 'Average engagement value', type: 'number' },
          { key: 'leadSources', label: 'Current lead sources', type: 'list' },
          { key: 'caseStudiesAvailable', label: 'Case studies / testimonials available (verified)', type: 'boolean' },
        ],
      },
    ],
    offeringFields: [
      { key: 'deliverables', label: 'Deliverables', type: 'list' },
      { key: 'deliveryTime', label: 'Delivery time', type: 'text' },
      { key: 'pricingBasis', label: 'Pricing basis', type: 'select', options: ['Fixed fee', 'Hourly / day rate', 'Retainer', 'Performance-based'] },
    ],
    starterTasks: [
      { title: 'Review lead-to-client pipeline and conversion points', type: 'RESEARCH' },
      { title: 'Collect verified case studies and proof points', type: 'CONTENT' },
    ],
  },
  {
    key: 'COACHING_EDUCATION',
    label: 'Coaching & education',
    description: 'Coaches, course creators, academies and training providers.',
    examples: ['Online courses', 'Cohort programmes', '1:1 coaching', 'Training academies'],
    defaultOfferingType: 'PROGRAM',
    suggestedOfferingTypes: ['PROGRAM', 'SUBSCRIPTION', 'DIGITAL_PRODUCT', 'SERVICE'],
    suggestedChannels: ['Instagram', 'YouTube', 'Email', 'Telegram', 'WhatsApp Channels', 'Meta Ads', 'Events'],
    notices: [],
    sections: [
      {
        key: 'coaching',
        title: 'Programme, enrolment & retention',
        fields: [
          {
            key: 'programmeFormat',
            label: 'Programme format',
            type: 'multiselect',
            required: true,
            options: ['1:1', 'Group', 'Cohort', 'Self-paced', 'Hybrid', 'In-person'],
          },
          {
            key: 'enrolmentModel',
            label: 'Enrolment model',
            type: 'select',
            required: true,
            options: ['Evergreen', 'Launch-based', 'Application only', 'Intake dates'],
          },
          { key: 'studentOutcomes', label: 'Documented student outcomes', type: 'textarea' },
          { key: 'completionRate', label: 'Completion rate (%)', type: 'number' },
          { key: 'retentionPath', label: 'Retention / upsell path', type: 'textarea' },
          { key: 'accreditation', label: 'Accreditation / certification', type: 'text' },
        ],
      },
    ],
    offeringFields: [
      { key: 'format', label: 'Format', type: 'select', options: ['1:1', 'Group', 'Cohort', 'Self-paced', 'Hybrid'] },
      { key: 'durationWeeks', label: 'Duration (weeks)', type: 'number' },
      { key: 'seats', label: 'Seats per intake', type: 'number' },
      { key: 'outcomes', label: 'Promised outcomes (must be verifiable)', type: 'list' },
      { key: 'includes', label: 'What is included', type: 'list' },
    ],
    starterTasks: [
      { title: 'Map enrolment journey (lead magnet → call/checkout)', type: 'RESEARCH' },
      { title: 'Review programme design and student retention points', type: 'RESEARCH' },
    ],
  },
  {
    key: 'MANUFACTURING',
    label: 'Manufacturing / factory',
    description: 'Factories, OEM / ODM producers and industrial suppliers.',
    examples: ['OEM factories', 'Industrial suppliers', 'Contract manufacturers'],
    defaultOfferingType: 'PHYSICAL_PRODUCT',
    suggestedOfferingTypes: ['PHYSICAL_PRODUCT', 'SERVICE'],
    suggestedChannels: ['LinkedIn', 'Trade shows', 'SEO', 'Outbound sales', 'Partnerships', 'Marketplaces'],
    notices: [],
    sections: [
      {
        key: 'manufacturing',
        title: 'Production, supply & distribution',
        fields: [
          { key: 'productsManufactured', label: 'Products manufactured', type: 'list', required: true },
          { key: 'productionCapacity', label: 'Production capacity (per month)', type: 'text', required: true },
          { key: 'capacityUtilisation', label: 'Current capacity utilisation (%)', type: 'number' },
          { key: 'moq', label: 'Typical minimum order quantity', type: 'text' },
          { key: 'leadTimes', label: 'Typical lead times', type: 'text' },
          { key: 'certifications', label: 'Certifications (ISO, CE…)', type: 'list' },
          {
            key: 'buyerTypes',
            label: 'Buyer types',
            type: 'multiselect',
            options: ['OEM / brands', 'Distributors', 'Retailers', 'Government', 'End customers'],
          },
          { key: 'exportMarkets', label: 'Export markets', type: 'list' },
          { key: 'supplyRisks', label: 'Supply chain risks / dependencies', type: 'textarea' },
        ],
      },
    ],
    offeringFields: [
      { key: 'moq', label: 'MOQ', type: 'number' },
      { key: 'leadTimeDays', label: 'Lead time (days)', type: 'number' },
      { key: 'customisable', label: 'Customisable / private label', type: 'boolean' },
      { key: 'certifications', label: 'Certifications', type: 'list' },
      { key: 'specSheetUrl', label: 'Spec sheet URL', type: 'url' },
    ],
    starterTasks: [
      { title: 'Confirm production capacity, MOQs and lead times', type: 'RESEARCH' },
      { title: 'Map distributor / buyer landscape and trade channels', type: 'RESEARCH' },
    ],
  },
  {
    key: 'LOCAL_BUSINESS',
    label: 'Local business',
    description: 'Businesses serving customers in a specific area.',
    examples: ['Restaurants', 'Salons', 'Gyms', 'Dental clinics', 'Real estate'],
    defaultOfferingType: 'SERVICE',
    suggestedOfferingTypes: ['SERVICE', 'PHYSICAL_PRODUCT', 'SUBSCRIPTION'],
    suggestedChannels: ['Google Business Profile', 'Instagram', 'Facebook', 'Meta Ads', 'Google Ads', 'WhatsApp Channels'],
    notices: [],
    sections: [
      {
        key: 'local',
        title: 'Locations & local presence',
        fields: [
          { key: 'locationCount', label: 'Number of locations', type: 'number', required: true },
          { key: 'serviceArea', label: 'Service area / radius', type: 'text', required: true },
          {
            key: 'googleBusinessProfile',
            label: 'Google Business Profile status',
            type: 'select',
            options: ['Claimed & active', 'Claimed, inactive', 'Not claimed', 'Unknown'],
          },
          {
            key: 'bookingMethod',
            label: 'How do customers book / order?',
            type: 'multiselect',
            options: ['Walk-in', 'Phone', 'WhatsApp', 'Online booking', 'Delivery apps', 'Website'],
          },
          { key: 'peakTimes', label: 'Peak times / seasons', type: 'text' },
          { key: 'reviewRating', label: 'Average review rating', type: 'number' },
        ],
      },
    ],
    offeringFields: [
      { key: 'duration', label: 'Duration', type: 'text' },
      { key: 'bookingRequired', label: 'Booking required', type: 'boolean' },
      { key: 'availableAt', label: 'Available at locations', type: 'list' },
    ],
    starterTasks: [
      { title: 'Audit Google Business Profile and local listings', type: 'RESEARCH' },
      { title: 'Review public reviews and recurring feedback', type: 'RESEARCH' },
    ],
  },
  {
    key: 'CRYPTO_BLOCKCHAIN',
    label: 'Crypto / blockchain',
    description: 'Protocols, tokens, exchanges, wallets and Web3 products.',
    examples: ['DeFi protocols', 'Wallets', 'Exchanges', 'NFT projects', 'Infrastructure'],
    defaultOfferingType: 'TOKEN_PROTOCOL',
    suggestedOfferingTypes: ['TOKEN_PROTOCOL', 'SOFTWARE', 'SERVICE'],
    suggestedChannels: ['X (Twitter)', 'Telegram', 'Discord', 'Medium', 'Influencers / KOLs', 'PR / Media', 'Reddit'],
    notices: [
      'Label uncertain or unverified information explicitly – do not repeat product claims as fact.',
      'Marketing analysis must not be presented as investment, legal or financial advice.',
      "Check each ad platform's crypto advertising policy and the client's jurisdiction before planning paid media.",
    ],
    sections: [
      {
        key: 'crypto',
        title: 'Project, token & public information',
        fields: [
          {
            key: 'projectCategory',
            label: 'Project category',
            type: 'select',
            required: true,
            options: ['Layer 1 / Layer 2', 'DeFi', 'Exchange', 'Wallet', 'NFT / Digital collectibles', 'GameFi', 'Infrastructure / tooling', 'RWA', 'Other'],
          },
          { key: 'chains', label: 'Chains / networks', type: 'list' },
          {
            key: 'tokenStatus',
            label: 'Token status',
            type: 'select',
            required: true,
            options: ['No token', 'Pre-TGE', 'Live token', 'Not disclosed'],
          },
          { key: 'whitepaperUrl', label: 'Whitepaper / docs URL', type: 'url' },
          { key: 'auditLinks', label: 'Security audit links', type: 'list' },
          { key: 'jurisdictions', label: 'Jurisdictions / regulatory considerations', type: 'textarea' },
          { key: 'communityChannels', label: 'Community channels (Telegram, Discord…)', type: 'list' },
          { key: 'claimsToVerify', label: 'Public claims that need verification', type: 'list' },
          { key: 'complianceContact', label: 'Client legal / compliance contact', type: 'text' },
        ],
      },
    ],
    offeringFields: [
      {
        key: 'component',
        label: 'Component',
        type: 'select',
        options: ['Token', 'Protocol', 'dApp', 'Wallet', 'Exchange feature', 'NFT collection', 'Infrastructure', 'Other'],
      },
      { key: 'chains', label: 'Chains', type: 'list' },
      { key: 'contractAddress', label: 'Contract address (public)', type: 'text' },
      { key: 'docsUrl', label: 'Docs URL', type: 'url' },
      { key: 'claimsToVerify', label: 'Claims to verify', type: 'list' },
    ],
    starterTasks: [
      { title: 'Review public information, docs and audits (label unverified items)', type: 'RESEARCH' },
      { title: 'Check ad-platform crypto policies for target markets', type: 'RESEARCH' },
      { title: 'Confirm compliance review process with client', type: 'APPROVAL' },
    ],
  },
  {
    key: 'OTHER',
    label: 'Other / custom',
    description: 'Any other business type – describe what makes it specific.',
    examples: ['Non-profits', 'Public sector', 'Hybrid models'],
    defaultOfferingType: 'OTHER',
    suggestedOfferingTypes: ['OTHER', 'SERVICE', 'PHYSICAL_PRODUCT', 'DIGITAL_PRODUCT'],
    suggestedChannels: ['Website', 'SEO', 'Instagram', 'LinkedIn', 'Email'],
    notices: [],
    sections: [
      {
        key: 'custom',
        title: 'Business specifics',
        fields: [
          { key: 'businessTypeDescription', label: 'Describe the business type', type: 'textarea', required: true },
          { key: 'sectorSpecificQuestions', label: 'Sector-specific questions to answer', type: 'list' },
          { key: 'regulatoryNotes', label: 'Regulatory / compliance notes', type: 'textarea' },
        ],
      },
    ],
    offeringFields: [{ key: 'keyAttributes', label: 'Key attributes', type: 'list' }],
    starterTasks: [],
  },
];

const SECTOR_MAP = new Map(SECTORS.map((s) => [s.key, s]));

export function getSector(key: Sector): SectorDefinition {
  const def = SECTOR_MAP.get(key);
  if (!def) throw new Error(`Unknown sector ${key}`);
  return def;
}

export function normaliseCustomerModels(value: unknown): CustomerModel[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is CustomerModel => (CUSTOMER_MODELS as readonly string[]).includes(String(v)));
}

/** Builds the full intake form for a project. */
export function buildIntakeSchema(sector: Sector, customerModels: unknown): IntakeSection[] {
  const def = getSector(sector);
  const models = normaliseCustomerModels(customerModels);
  const sections: IntakeSection[] = [];
  const [business, goals, customers, ...restCore] = CORE_SECTIONS;
  sections.push({ ...business, origin: 'core' }, { ...goals, origin: 'core' }, { ...customers, origin: 'core' });
  if (models.some((m) => B2B_MODELS.includes(m))) sections.push({ ...B2B_SECTION, origin: 'customer-model' });
  if (models.some((m) => B2C_MODELS.includes(m))) sections.push({ ...B2C_SECTION, origin: 'customer-model' });
  for (const s of def.sections) sections.push({ ...s, origin: 'sector' });
  for (const s of restCore) sections.push({ ...s, origin: 'core' });
  return sections;
}

export function starterTasksFor(sector: Sector): StarterTask[] {
  return [...COMMON_STARTER_TASKS, ...getSector(sector).starterTasks];
}
