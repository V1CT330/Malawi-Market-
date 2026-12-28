import React from "react";
import {
  Home, Compass, Search, Heart, UserRound, LayoutGrid, Layers, Star, ShoppingBag, QrCode, Monitor,
  Cpu, Shirt, House, Smartphone, Laptop, Sparkles, Sprout, CarFront, Dumbbell,
  BookOpen, CookingPot, BriefcaseBusiness, Store, Package, Bell, Megaphone, Building2,
  Settings, LayoutDashboard, FileText, TrendingUp, Newspaper, Briefcase, CloudSun, SlidersHorizontal,
  MapPin, Trophy, CloudOff, MessageCircle, Filter, ArrowUpDown, ChevronDown
} from "lucide-react-native";

const icons = {
  home: Home, explore: Compass, search: Search, wishlist: Heart, account: UserRound, "message-circle": MessageCircle,
  categories: LayoutGrid, "all-categories": LayoutGrid, all: LayoutGrid, "all-products": Layers, featured: Star, cart: ShoppingBag, qr: QrCode, scan: QrCode,
  electronics: Cpu, fashion: Shirt, "home-living": House, "phones-tablets": Smartphone, "phones-accessories": Smartphone, smartphone: Smartphone,
  computers: Monitor, beauty: Sparkles, agriculture: Sprout, "vehicles-parts": CarFront,
  "sports-outdoors": Dumbbell, "books-education": BookOpen, "kitchen-dining": CookingPot,
  "business-supplies": BriefcaseBusiness, seller: Store, orders: Package,
  notifications: Bell, "cloud-off": CloudOff, settings: Settings, admin: LayoutDashboard, drafts: FileText, store: Store, businesses: Building2, advertise: Megaphone, megaphone: Megaphone, business: Building2, "map-location": MapPin, sliders: SlidersHorizontal, package: Package,
  stocks: TrendingUp, news: Newspaper, jobs: Briefcase, weather: CloudSun, map: MapPin,
  football: Trophy, filter: Filter, sort: ArrowUpDown, "chevron-down": ChevronDown, food: CookingPot, car: CarFront, jobs: Briefcase
};

type Props = { name: string; size?: number; color?: string; filled?: boolean };

export function MarketIcon({ name, size = 22, color = "#e87520", filled = false }: Props) {
  const Icon = icons[name as keyof typeof icons] ?? LayoutGrid;
  return <Icon size={size} color={color} fill={filled ? color : "none"} strokeWidth={2.1} />;
}
