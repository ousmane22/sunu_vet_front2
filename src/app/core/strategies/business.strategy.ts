export interface BusinessStrategy {
  type: 'veterinary';
  labels: {
    products: string;
    productType: string;
    productCategory: string;
    consultations?: string;
  };
  visibleMenus: string[];
  visibleFormFields: string[];
}

/** SunuVet est dédié aux cliniques vétérinaires : une seule stratégie. */
export const VETERINARY_STRATEGY: BusinessStrategy = {
  type: 'veterinary',
  labels: {
    products: 'Médicaments',
    productType: 'Type de galénique',
    productCategory: 'Catégorie',
    consultations: 'Consultations'
  },
  visibleMenus: ['Point de vente', 'Historique Ventes', 'Paiements', 'Gestion Caisses', 'Devis & Proformas', 'Clients', 'Clinique', 'Consultations', 'Médicaments', 'Catégories', 'Mouvements Stock', 'Inventaire physique', 'Rapport de stock', 'Dépenses', 'Personnel', 'Rapports', 'Paramètres'],
  visibleFormFields: ['name', 'sku', 'type', 'description', 'purchase_price', 'selling_price', 'stock_quantity', 'low_stock_threshold', 'expiry_date']
};
