import cowMilkImg from '../assets/images/branded_cow_milk_1798368240697.jpg';
import buffaloMilkImg from '../assets/images/branded_buffalo_milk_1798368242483.jpg';
import organicMilkImg from '../assets/images/branded_organic_milk_1798368244200.jpg';
import paneerImg from '../assets/images/hd_fresh_paneer_1798366489302.jpg';
import curdImg from '../assets/images/hd_fresh_curd_1798366489662.jpg';
import gheeImg from '../assets/images/branded_desi_ghee_1798368246085.jpg';
import type { Product } from '../types';

export const FARM_PRODUCTS: Product[] = [
  {
    id: 'cow-milk',
    title: 'Cow Milk',
    image: cowMilkImg,
    price: '₹50',
    priceValue: 50,
    desc: 'Pure A2 Cow Milk · 500ml',
    tag: 'Best Seller',
    category: 'Milk',
  },
  {
    id: 'buffalo-milk',
    title: 'Buffalo Milk',
    image: buffaloMilkImg,
    price: '₹60',
    priceValue: 60,
    desc: 'Thick Creamy Buffalo Milk · 500ml',
    tag: 'High Protein',
    category: 'Milk',
  },
  {
    id: 'organic-milk',
    title: 'Organic Milk',
    image: organicMilkImg,
    price: '₹70',
    priceValue: 70,
    desc: 'Pasture-Grazed Organic · 500ml',
    tag: 'Organic',
    category: 'Milk',
  },
  {
    id: 'paneer',
    title: 'Fresh Paneer',
    image: paneerImg,
    price: '₹90',
    priceValue: 90,
    desc: 'Soft Artisanal Cottage Cheese · 200g',
    tag: 'Fresh Batch',
    category: 'Paneer',
  },
  {
    id: 'farm-curd',
    title: 'Matka Curd',
    image: curdImg,
    price: '₹45',
    priceValue: 45,
    desc: 'Thick Clay-Pot Set Dahi · 400g',
    tag: 'Homestyle',
    category: 'Curd',
  },
  {
    id: 'desi-ghee',
    title: 'A2 Desi Ghee',
    image: gheeImg,
    price: '₹390',
    priceValue: 390,
    desc: 'Traditional Bilona Cow Ghee · 250ml',
    tag: 'Small Batch',
    category: 'Ghee',
  },
];
