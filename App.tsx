import React, { useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  SafeAreaView, ScrollView, View, Text, TextInput, Image, Pressable, Linking, Alert, BackHandler, Modal,
  StatusBar, StyleSheet, FlatList, ActivityIndicator, RefreshControl, Platform, useWindowDimensions
} from "react-native";
import { supabase } from "./src/lib/supabase";
import { processAuthCallback } from "./src/lib/auth-callback";
import { ExploreScreens } from "./src/screens/ExploreScreens";
import { AccountScreens } from "./src/screens/AccountScreens";
import { ProductReviews } from "./src/components/ProductReviews";
import { CheckoutScreen } from "./src/screens/CheckoutScreen";
import { QRToolsScreen } from "./src/screens/QRToolsScreen";
import { MessagesScreen } from "./src/screens/MessagesScreen";
import { marketText, MarketLanguage } from "./src/lib/i18n";
import { MarketIcon } from "./src/components/MarketIcon";
import { MarketSkeleton } from "./src/components/MarketSkeleton";
import { AppButton, IconButton } from "./src/components/AppButton";
import { marketColors, marketType, marketElevation } from "./src/theme/marketTheme";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";

type Category = { id: string; name: string; slug: string; icon?: string | null };
type Product = {
  id: string;
  title: string;
  description?: string | null;
  price_mwk: number;
  compare_at_price_mwk?: number | null;
  condition: string;
  stock_quantity: number;
  location?: string | null;
  is_featured: boolean;
  category?: { name: string; slug: string } | null;
  seller?: { name: string; slug: string; location?: string | null; is_verified: boolean } | null;
  images?: { image_url: string; sort_order: number; is_primary: boolean }[];
  demo?: boolean;
};
type AdCampaign={id:string;business_name:string;title:string;body:string;destination_url:string;image_url:string;placement:"homepage"|"search"|"feed"|"business"};
type RawProduct = Omit<Product, "category" | "seller"> & { category?: Product["category"] | Product["category"][]; seller?: Product["seller"] | Product["seller"][] };
const money = (n: number) => "MK " + Number(n || 0).toLocaleString("en-US");
const productImage = (p: Product) =>
  p.images?.find(x => x.is_primary)?.image_url ??
  [...(p.images ?? [])].sort((a,b) => a.sort_order-b.sort_order)[0]?.image_url;

const optimizeMarketImage = (url: string | undefined, lowData: boolean) => {
  if (!url || !lowData || !url.includes("images.unsplash.com")) return url;
  return url.replace(/([?&])w=\\d+/, "$1w=420").replace(/([?&])q=\\d+/, "$1q=55");
};

const mockProductImage = (p: Product, lowData = false) => {
  const text = `${p.title} ${p.category?.slug ?? ""} ${p.category?.name ?? ""}`.toLowerCase();
  const photo = /iphone|phone|mobile|electronic|tech/.test(text) ? "photo-1592899677977-9c10ca588bbd"
    : /handbag|bag/.test(text) ? "photo-1584917865442-de89df76afd3"
    : /dress|fashion|cloth|chitenje|shirt/.test(text) ? "photo-1595777457583-95e059d581b8"
    : /car|vehicle|auto|motor|hilux/.test(text) ? "photo-1621007947382-bb3c3994e3fb"
    : /shoe|sneaker|footwear/.test(text) ? "photo-1542291026-7eec264c27ff"
    : /food|grocery|produce|farm|chicken|rice/.test(text) ? "photo-1532550907401-a500c9a57435"
    : /earbud|headphone|airpod/.test(text) ? "photo-1606220945770-b5b6c2c55bf1"
    : /blender|kitchen/.test(text) ? "photo-1570222094114-d054a817e56b"
    : /watch/.test(text) ? "photo-1523275335684-37898b6baf30"
    : "photo-1523275335684-37898b6baf30";
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=${lowData ? 420 : 900}&q=${lowData ? 55 : 82}`;
};

const DEMO_PRODUCTS: Product[] = [
  {id:"demo-iphone",title:"iPhone 13 128GB",price_mwk:420000,condition:"used",stock_quantity:3,location:"Area 47, Lilongwe",is_featured:true,category:{name:"Phones",slug:"phones"},seller:{name:"Malawi Electronics",slug:"malawi-electronics",location:"Lilongwe",is_verified:true},demo:true},
  {id:"demo-bag",title:"Leather Handbag",price_mwk:35000,condition:"new",stock_quantity:5,location:"City Centre, Lilongwe",is_featured:true,category:{name:"Fashion",slug:"fashion"},seller:{name:"Kakomo Boutique",slug:"kakomo-boutique",location:"Lilongwe",is_verified:true},demo:true},
  {id:"demo-dress",title:"Ankara Maxi Dress",price_mwk:22000,condition:"new",stock_quantity:5,location:"Blantyre Market, Blantyre",is_featured:true,category:{name:"Fashion",slug:"fashion"},seller:{name:"Kakomo Boutique",slug:"kakomo-boutique",location:"Blantyre",is_verified:true},demo:true},
  {id:"demo-food",title:"Grilled Chicken & Rice",price_mwk:6500,condition:"new",stock_quantity:5,location:"Old Town, Lilongwe",is_featured:true,category:{name:"Food",slug:"food"},seller:{name:"Nyanja Foods",slug:"nyanja-foods",location:"Lilongwe",is_verified:true},demo:true},
  {id:"demo-hilux",title:"Toyota Hilux 2020",price_mwk:18500000,condition:"used",stock_quantity:1,location:"Ginnery Corner, Blantyre",is_featured:true,category:{name:"Cars",slug:"cars"},seller:{name:"Malawi Motors",slug:"malawi-motors",location:"Blantyre",is_verified:true},demo:true},
  {id:"demo-earbuds",title:"Wireless Earbuds Pro",price_mwk:18000,condition:"new",stock_quantity:8,location:"Area 25, Lilongwe",is_featured:true,category:{name:"Phones",slug:"phones"},seller:{name:"Malawi Electronics",slug:"malawi-electronics",location:"Lilongwe",is_verified:true},demo:true},
  {id:"demo-blender",title:"Electric Blender 2-in-1",price_mwk:28000,condition:"new",stock_quantity:4,location:"Kamuzu Market, Lilongwe",is_featured:true,category:{name:"Home & Living",slug:"home-living"},seller:{name:"Malawi Electronics",slug:"malawi-electronics",location:"Lilongwe",is_verified:true},demo:true},
  {id:"demo-watch",title:"Smart Watch Series 8",price_mwk:32000,condition:"new",stock_quantity:6,location:"City Centre, Blantyre",is_featured:true,category:{name:"Phones",slug:"phones"},seller:{name:"Malawi Electronics",slug:"malawi-electronics",location:"Lilongwe",is_verified:true},demo:true}
];

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const promoScrollRef = useRef<ScrollView | null>(null);
  const [promoIndex, setPromoIndex] = useState(0);
  const isCompact = windowWidth < 360;
  const isTablet = windowWidth >= 600;
  const contentMaxWidth = windowWidth >= 900 ? 1180 : windowWidth >= 600 ? 900 : 680;
  const gridColumns = windowWidth >= 900 ? 4 : windowWidth >= 600 ? 3 : 2;
  const horizontalGutter = windowWidth >= 900 ? 24 : windowWidth >= 600 ? 20 : isCompact ? 10 : 14;
  const [tab, setTab] = useState("Home");
  const [language, setLanguage] = useState<MarketLanguage>("English");
  const [appearance,setAppearance]=useState<{theme:"light"|"dark";accentColor:string}>({theme:"light",accentColor:"#F97316"});
  const darkMode=appearance.theme==="dark";
  const palette={background:darkMode?"#202124":marketColors.canvas,surface:darkMode?"#1F2937":marketColors.surface,text:darkMode?"#FAF8F5":marketColors.text,muted:darkMode?"#CBD5E1":marketColors.secondaryText,border:darkMode?"#374151":marketColors.border,accent:appearance.accentColor,commerce:"#F97316",energy:"#F97316",success:"#16A34A",gold:"#E7B93F"};

  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState("relevance");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [accountInitialScreen, setAccountInitialScreen] = useState<"menu"|"seller">("menu");
  const [cart, setCart] = useState<string[]>([]);
  const [cartView, setCartView] = useState<"cart"|"wishlist">("cart");
  const cartRef = useRef<string[]>([]);
  const updateCart = (update: string[] | ((current: string[]) => string[])) => {
    const next = typeof update === "function" ? update(cartRef.current) : update;
    cartRef.current = next;
    setCart(next);
  };
  const [saved, setSaved] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [adCampaigns,setAdCampaigns]=useState<AdCampaign[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [messageProductId, setMessageProductId] = useState<string | null>(null);
  const clearMessageProduct = useCallback(() => setMessageProductId(null), []);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [homeName, setHomeName] = useState("there");
  const [homeLocation, setHomeLocation] = useState("");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const promoPageWidth = Math.max(280, Math.min(windowWidth, contentMaxWidth) - 36);
  const promoSlides = [
    { id:"deals", kicker:"LIMITED TIME", title:"Malawi Deals", body:"Up to 50% off this week. Great prices on local favourites!", product:products[0], color:"#F97316" },
    { id:"style", kicker:"LOCAL FINDS", title:"Fresh looks. Local sellers.", body:"Discover fashion and everyday essentials from local businesses.", product:products[1], color:"#D95F18" },
    { id:"creative", kicker:"SELLER SPOTLIGHT", title:"Shop local. Grow local.", body:"Find products and support businesses across Malawi.", product:products[2], color:"#B94C16" },
  ];
  useEffect(() => {
    if (tab !== "Home") return;
    const timer = setInterval(() => setPromoIndex(current => {
      const next = (current + 1) % promoSlides.length;
      promoScrollRef.current?.scrollTo({ x: next * promoPageWidth, animated: true });
      return next;
    }), 5200);
    return () => clearInterval(timer);
  }, [tab, promoPageWidth]);

  useEffect(() => {
    let active=true;
    AsyncStorage.getItem("@malawi-market/profile").then(raw=>{
      if(!active||!raw)return;
      try{const saved=JSON.parse(raw);const theme=saved.theme==="dark"?"dark":"light";const accentColor=/^#[0-9a-fA-F]{6}$/.test(saved.accentColor)?saved.accentColor:"#F97316";setAppearance({theme,accentColor});setHomeLocation(typeof saved.location==="string"?saved.location.trim():"");setDataSaver(saved.dataSaver===true);}catch{}
    }).catch(()=>{});
    return()=>{active=false;};
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (selected) {
        setSelected(null);
        return true;
      }
      if (checkout) {
        setCheckout(false);
        return true;
      }
      if (tab === "Explore" || tab === "Account") return false;
      if (tab !== "Home") {
        setTab("Home");
        setQrProduct(null);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [tab, selected, checkout]);

  useEffect(() => {
    let active = true;
    const loadHomeIdentity = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (active) { setHomeName("there"); setUnreadNotifications(0); }
        return;
      }
      const [profileResult, notificationResult] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
        supabase.from("market_notifications").select("id", { count: "exact", head: true })
          .eq("user_id", user.id).is("read_at", null),
      ]);
      if (!active) return;
      const metadataName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0];
      setHomeName(profileResult.data?.display_name?.trim() || metadataName || "there");
      setUnreadNotifications(notificationResult.count ?? 0);
    };
    void loadHomeIdentity();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      void loadHomeIdentity();
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const loadCatalogue = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setLoadError("");
    try {
      const [categoryResult, productResult] = await Promise.all([
        supabase.from("market_categories").select("id,name,slug,icon").eq("is_active", true).order("sort_order"),
        supabase.from("market_products")
          .select("id,title,description,price_mwk,compare_at_price_mwk,condition,stock_quantity,location,is_featured,category:market_categories(name,slug),seller:market_sellers(name,slug,location,is_verified),images:market_product_images(image_url,sort_order,is_primary)")
          .eq("status", "published")
          .order("is_featured", { ascending: false })
          .order("published_at", { ascending: false }),
      ]);
      const liveProducts = ((productResult.data ?? []) as unknown as RawProduct[]).map(p => ({
        ...p,
        category: Array.isArray(p.category) ? (p.category[0] ?? null) : (p.category ?? null),
        seller: Array.isArray(p.seller) ? (p.seller[0] ?? null) : (p.seller ?? null),
      })) as Product[];
      const now=new Date().toISOString();
      const adResult=await supabase.from("market_ad_campaigns")
        .select("id,business_name,title,body,destination_url,image_url,placement")
        .eq("status","active").eq("payment_status","paid")
        .or("starts_at.is.null,starts_at.lte."+now)
        .or("ends_at.is.null,ends_at.gt."+now)
        .order("created_at",{ascending:false}).limit(20);
      setAdCampaigns((adResult.data??[]) as AdCampaign[]);
      const mergedCategories = new Map<string, Category>();
      ((categoryResult.data ?? []) as Category[]).forEach(item => mergedCategories.set(item.slug, item));
      setCategories(Array.from(mergedCategories.values()).length ? Array.from(mergedCategories.values()) : [{id:"demo-phones",name:"Phones",slug:"phones",icon:"smartphone"},{id:"demo-fashion",name:"Fashion",slug:"fashion",icon:"fashion"},{id:"demo-food",name:"Food",slug:"food",icon:"food"},{id:"demo-cars",name:"Cars",slug:"cars",icon:"car"},{id:"demo-jobs",name:"Jobs",slug:"jobs",icon:"jobs"}]);
      setProducts(productResult.error ? [] : (liveProducts.length ? liveProducts : DEMO_PRODUCTS));
      if (productResult.error) setLoadError(productResult.error.message);
      else if (categoryResult.error) setLoadError(categoryResult.error.message);
    } catch (error:any) {
      setProducts([]);
      setCategories([]);
      setLoadError(error?.message || "The catalogue could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { void loadCatalogue(); }, []);
  useEffect(() => {
    for (const ad of adCampaigns) {
      void supabase.functions.invoke("onekhusa-payments", { body: { action: "track_ad_event", campaign_id: ad.id, event_type: "impression" } });
    }
  }, [adCampaigns]);

  useEffect(() => {
    void AsyncStorage.getItem("@malawi-market/profile").then(raw => {
      if (!raw) return;
      try {
        const saved = JSON.parse(raw);
        if (["English","Chichewa","Tumbuka"].includes(saved.language)) setLanguage(saved.language);
      } catch {}
    });
  }, []);
  useEffect(() => {
    const handleAuthUrl = async (url: string | null) => {
      if (!url || !url.startsWith("mw.wealthgrid.malawimarket://auth/")) return;
      try {
        const result = await processAuthCallback(url);
        if (result === "recovery") setPasswordRecovery(true);
        if (result === "recovery" || result === "google") setTab("Account");
      } catch (error) {
        console.warn("Authentication callback could not be processed", error);
      }
    };
    void Linking.getInitialURL().then(handleAuthUrl);
    const subscription = Linking.addEventListener("url", event => { void handleAuthUrl(event.url); });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([AsyncStorage.getItem("@malawi-market/cart"), AsyncStorage.getItem("@malawi-market/wishlist")]).then(([c, w]) => {
      if (!active) return;
      try { if (c) { const restoredCart=JSON.parse(c); if(Array.isArray(restoredCart)){updateCart(restoredCart);} } } catch {}
      try { if (w) setSaved(JSON.parse(w)); } catch {}
      setStorageReady(true);
    }).catch(() => setStorageReady(true));
    return () => { active = false; };
  }, []);
  useEffect(() => { cartRef.current = cart; }, [cart]);
  useEffect(() => {
    if (!storageReady) return;
    void AsyncStorage.multiSet([["@malawi-market/cart", JSON.stringify(cart)], ["@malawi-market/wishlist", JSON.stringify(saved)]]);
  }, [cart, saved, storageReady]);

  const filtered = useMemo(() => {
    const rows = products.filter(p => {
      const matchesCategory = category === "all" || p.category?.slug === category;
      const searchText = query.trim().toLowerCase();
      const matchesQuery = !searchText || p.title.toLowerCase().includes(searchText) ||
        (p.description ?? "").toLowerCase().includes(searchText) ||
        (p.seller?.name ?? "").toLowerCase().includes(searchText) ||
        (p.category?.name ?? "").toLowerCase().includes(searchText) ||
        (p.location ?? "").toLowerCase().includes(searchText);
      const matchesCondition = conditionFilter === "all" || p.condition.toLowerCase() === conditionFilter;
      const min = priceMin.trim() ? Number(priceMin) : null;
      const max = priceMax.trim() ? Number(priceMax) : null;
      const matchesPrice = (min === null || (Number.isFinite(min) && p.price_mwk >= min)) && (max === null || (Number.isFinite(max) && p.price_mwk <= max));
      const location = (p.location || p.seller?.location || "").toLowerCase();
      const matchesLocation = !locationFilter.trim() || location.includes(locationFilter.trim().toLowerCase());
      return matchesCategory && matchesQuery && matchesCondition && matchesPrice && matchesLocation;
    });
    if (sortBy === "price-low") return rows.sort((a,b) => a.price_mwk-b.price_mwk);
    if (sortBy === "price-high") return rows.sort((a,b) => b.price_mwk-a.price_mwk);
    if (sortBy === "name") return rows.sort((a,b) => a.title.localeCompare(b.title));
    return rows.sort((a,b) => Number(b.is_featured)-Number(a.is_featured));
  }, [products, category, query, conditionFilter, sortBy, priceMin, priceMax, locationFilter]);

  const buyNow = (id: string, quantity = 1) => {
    const product = products.find(p => p.id === id);
    if (!product || product.demo) { Alert.alert("Unavailable", "This listing cannot be purchased through checkout."); return; }
    const inCart = cartRef.current.filter(x => x === id).length;
    if (!Number.isInteger(quantity) || quantity < 1 || Number(product.stock_quantity) < inCart + quantity) { Alert.alert("Stock limit reached", "The requested quantity is not available."); return; }
    updateCart([...cartRef.current, ...Array(quantity).fill(id)]);
    setSelected(null);
    setCheckout(true);
  };

  const addToCart = (id: string, quantity = 1) => {
    const product = products.find(p => p.id === id);
    if (!product) return false;
    if (product.demo) {
      Alert.alert("Demo listing", "This sample product is for preview only. Real checkout is available when a verified seller publishes a live listing.");
      return false;
    }
    const currentCart = cartRef.current;
    const inCart = currentCart.filter(x => x === id).length;
    if (!Number.isInteger(quantity) || quantity < 1 || Number(product.stock_quantity) < inCart + quantity) {
      Alert.alert("Stock limit reached", "The requested quantity is not available.");
      return false;
    }
    const nextCart = [...currentCart, ...Array(quantity).fill(id)];
    updateCart(nextCart);
    return true;
  };
  const toggleSaved = (id: string) =>
    setSaved(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);
  const handleQrScan = (rawValue: string) => {
    const match = rawValue.trim().match(/^mw\.wealthgrid\.malawimarket:\/\/product\/([A-Za-z0-9-]+)$/i);
    if (!match) {
      Alert.alert("Unsupported QR code", "This code is not a Malawi Market product QR code.");
      return;
    }
    const product = products.find(item => item.id === match[1] && !item.demo);
    if (!product) {
      Alert.alert("Product unavailable", "This product is not currently available in the loaded marketplace catalogue.");
      return;
    }
    setSelectedImageIndex(0);
    setSelected(product);
    setTab("Home");
  };
  const cartProducts = Array.from(new Set(cart)).map(id => ({ product: products.find(p => p.id === id), quantity: cart.filter(x => x === id).length })).filter((x): x is { product: Product; quantity: number } => Boolean(x.product));
  const cartTotal = cartProducts.reduce((sum, item) => sum + Number(item.product.price_mwk) * item.quantity, 0);
  const savedProducts = products.filter(p => saved.includes(p.id));
  const flashProducts = products.filter(p => p.is_featured && !p.demo).slice(0, 8);
  const recommendedProducts = products.filter(p => !p.demo).slice(0, 8);
  const selectedImages = [...(selected?.images??[])].sort((left,right)=>Number(left.sort_order)-Number(right.sort_order));
  const shortcuts: [string, string, () => void][] = [
    ["categories", "All categories", () => { setCategory("all"); setTab("Search"); }],
    ["featured", "Featured", () => { setSortBy("relevance"); setTab("Search"); }],
    ["wishlist", "Wishlist", () => { setTab("Cart"); setCartView("wishlist"); }],
    ["cart", "My cart", () => setTab("Cart")],
    ["qr", "QR codes", () => { setQrProduct(null); setTab("QR"); }],
  ];

  const productCard = ({ item, showAddToCart = true }: { item: Product; showAddToCart?: boolean }) => {
    const image = optimizeMarketImage(productImage(item), dataSaver) || mockProductImage(item, dataSaver);
    return <Pressable android_ripple={{color:"#FFF7ED"}} style={({pressed})=>[s.card,{backgroundColor:palette.surface,borderColor:palette.border},pressed&&{opacity:0.94,transform:[{scale:0.99}]}]} onPress={() => {setSelectedImageIndex(0);setSelectedQuantity(1);setSelected(item);}}>
      <View style={[s.imageWrap,{backgroundColor:darkMode?"#252b35":"#f3f4f6"}]}>
        {image ? <Image source={{uri:image}} style={s.productImage} resizeMode="cover" /> :
          <View style={[s.productImage,s.imagePlaceholder]}><Text style={s.placeholderText}>No image</Text></View>}
        {item.condition ? <Text style={[s.badge,{backgroundColor:item.condition.toLowerCase()==="new"?"#10B981":"#F59E0B"}]}>{item.condition.toUpperCase()}</Text> : null}
        <Pressable style={s.heart} onPress={(event) => {event.stopPropagation();toggleSaved(item.id);}}>
          <MarketIcon name="wishlist" size={19} color={saved.includes(item.id)?"#EF4444":(darkMode?"#d4d8df":"#6B7280")} filled={saved.includes(item.id)} />
        </Pressable>
      </View>
      <View style={s.cardInfo}>
        <Text numberOfLines={2} style={[s.productName,{color:palette.text}]}>{item.title}</Text>
        <Text style={[s.price,{color:palette.text}]}>{money(item.price_mwk)}</Text>
        {item.compare_at_price_mwk ? <Text style={s.oldPrice}>{money(item.compare_at_price_mwk)}</Text> : null}
        <Text numberOfLines={1} style={[s.seller,{color:palette.muted}]}>{item.seller?.name ?? "Malawi Market seller"}{item.seller?.is_verified ? "  ✓ Verified" : ""}</Text>
        {(item.location || item.seller?.location) ? <Text numberOfLines={1} style={s.productLocation}>{item.location || item.seller?.location}</Text> : null}
        {showAddToCart ? <Pressable disabled={item.stock_quantity<=0||!!item.demo} style={[s.addButton,{backgroundColor:item.stock_quantity<=0?"#858b94":palette.accent}]} onPress={(event) => {event.stopPropagation();const added=addToCart(item.id);if(added&&tab==="Cart"&&cartView==="wishlist")setSaved(current=>current.filter(id=>id!==item.id));}}><Text style={s.addText}>{marketText(language,item.demo?"Preview only":item.stock_quantity>0?(tab==="Cart"&&cartView==="wishlist"?"Move to cart":"Add to cart"):"Out of stock")}</Text></Pressable> : null}
      </View>
    </Pressable>;
  };

  const adPlacement=(placement:"homepage"|"search"|"feed"|"business")=>adCampaigns.filter(ad=>ad.placement===placement).slice(0,2).map(ad=><Pressable key={ad.id} accessibilityRole="link" accessibilityLabel={"Sponsored: "+ad.title} style={s.adCard} onPress={()=>{void supabase.functions.invoke("onekhusa-payments",{body:{action:"track_ad_event",campaign_id:ad.id,event_type:"click"}});void Linking.openURL(ad.destination_url).catch(()=>Alert.alert("Unable to open advertisement","Check your internet connection and try again."));}}><Image source={{uri:ad.image_url}} style={s.adImage} resizeMode="cover"/><View style={s.adCopy}><Text style={s.adLabel}>SPONSORED · {ad.business_name}</Text><Text numberOfLines={2} style={s.adTitle}>{ad.title}</Text><Text numberOfLines={2} style={s.adBody}>{ad.body}</Text><Text style={s.adLink}>Learn more ›</Text></View></Pressable>);
  const nav = <View style={[s.bottomNav,{bottom:8,height:68,left:isTablet?18:8,right:isTablet?18:8,backgroundColor:darkMode?"rgba(31,41,55,0.96)":"rgba(255,255,255,0.92)",borderTopColor:darkMode?"rgba(55,65,81,0.85)":"rgba(229,231,235,0.7)"}]}>
    {[
      ["Home","Home","home"],
      ["Explore","Explore","explore"],
      ["Search","Shop","search"],
      ["Messages","Messages","message-circle"],
      ["Account","Account","account"],
    ].map(([tabName,label,icon]) =>
      <Pressable key={tabName} accessibilityRole="button" accessibilityState={{selected:tab===tabName}} onPress={() => { setSelected(null); if(tabName==="Account")setAccountInitialScreen("menu"); if(tabName==="Cart")setCartView("cart"); setTab(tabName); }} style={[s.navItem,{backgroundColor:"transparent",borderRadius:16,marginHorizontal:3}]}>
        <View style={[s.navIndicator,tab===tabName&&s.navIndicatorActive]}/>
        <MarketIcon name={icon} size={isCompact?20:22} color={tab===tabName?"#F97316":palette.muted} filled={tab===tabName} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.navLabel,{color:tab===tabName?"#F97316":palette.muted,fontWeight:tab===tabName?"800":"600",fontSize:isCompact?11:12}]}>{marketText(language,label)}</Text>
      </Pressable>)}
  </View>;

  const emptyCatalogue = <View style={s.emptyBox}>
    <View style={s.emptyIconBadge}><MarketIcon name={loadError?"cloud-off":"package"} size={26} color="#F26B1D"/></View>
    <Text style={s.emptyTitle}>{loadError?"Offline — check connection":"No products listed yet"}</Text>
    <Text style={s.empty}>{loadError?"The marketplace could not connect. Check your internet and retry.":"New local listings will appear here as sellers publish products."}</Text>
    {loadError ? <AppButton label="Retry" compact onPress={()=>void loadCatalogue(true)}/> : <AppButton label="List a Product" fullWidth onPress={()=>{setAccountInitialScreen("seller");setTab("Account");}}/>}
  </View>;

  return <SafeAreaView style={[s.safe,{backgroundColor:palette.background,paddingTop:Platform.OS==="android"?(StatusBar.currentHeight ?? 0):0,paddingBottom:Platform.OS==="android"?48:0}]}>
    <StatusBar translucent backgroundColor="transparent" barStyle={darkMode?"light-content":"dark-content"} />
    <View style={{width:"100%",maxWidth:contentMaxWidth,alignSelf:"center",flex:1,overflow:"hidden",backgroundColor:palette.background}}>
    {checkout ? <CheckoutScreen items={cartProducts.map(({product,quantity})=>({id:product.id,title:product.title,price_mwk:product.price_mwk,quantity,demo:product.demo}))} onBack={()=>setCheckout(false)} onComplete={()=>{updateCart([]);setCheckout(false);setTab("Home");}} onOrderCreated={()=>{updateCart([]);}} />
    : selected ? <View style={{flex:1}}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:120,paddingHorizontal:isTablet?18:0}}>
      <Pressable onPress={() => setSelected(null)} style={s.back}><Text style={s.backText}>‹  {marketText(language,"Back to shopping")}</Text></Pressable>
      {selectedImages.length ? <View style={{position:"relative"}}><ScrollView showsVerticalScrollIndicator={false} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{height:Math.min(440,Math.max(230,windowWidth*0.68))}} onMomentumScrollEnd={event=>setSelectedImageIndex(Math.round(event.nativeEvent.contentOffset.x/windowWidth))}>{selectedImages.map((image,index)=><Image key={image.image_url+index} source={{uri:optimizeMarketImage(image.image_url, dataSaver) || image.image_url}} style={[s.detailImage,{width:windowWidth,height:Math.min(440,Math.max(230,windowWidth*0.68))}]} resizeMode="cover" />)}</ScrollView><View style={s.imageCounter}><Text style={s.imageCounterText}>{Math.min(selectedImageIndex+1,selectedImages.length)} / {selectedImages.length}</Text></View></View> :
        <Image source={{uri:mockProductImage(selected, dataSaver)}} style={[s.detailImage,{height:Math.min(440,Math.max(230,windowWidth*0.68))}]} resizeMode="cover"/>}
      <View style={{padding:18}}>
        <Text style={[s.detailTitle,{color:palette.text}]}>{selected.title}</Text>
        <Text style={[s.priceLarge,{color:palette.accent}]}>{money(selected.price_mwk)}</Text>
        <View style={s.sellerDetailCard}><View style={{flex:1}}><Text style={s.sellerDetailLabel}>SELLER</Text><Text style={[s.seller,{color:palette.text,fontWeight:"700"}]}>{selected.seller?.name ?? "Malawi Market seller"}{selected.seller?.is_verified ? "  ✓ Verified" : ""}</Text><Text style={s.detailMeta}>{selected.location || selected.seller?.location || "Location not provided"}</Text></View><View style={s.sellerTrustBadge}><Text style={s.sellerTrustText}>{selected.seller?.is_verified ? "VERIFIED" : "MARKETPLACE"}</Text></View></View>
        <Text style={s.detailMeta}>{selected.category?.name ?? "Marketplace"} · {selected.condition} · {selected.stock_quantity} available{selected.location ? " · "+selected.location : ""}</Text>
        <View style={s.detailQuantityRow}>
          <Text style={[s.detailQuantityLabel,{color:palette.text}]}>Quantity</Text>
          <View style={s.detailQuantityControls}>
            <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={selectedQuantity<=1} onPress={()=>setSelectedQuantity(value=>Math.max(1,value-1))} style={s.detailQuantityButton}><Text style={s.detailQuantityButtonText}>−</Text></Pressable>
            <Text style={[s.detailQuantityValue,{color:palette.text}]}>{selectedQuantity}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={selectedQuantity>=selected.stock_quantity} onPress={()=>setSelectedQuantity(value=>Math.min(selected.stock_quantity,value+1))} style={s.detailQuantityButton}><Text style={s.detailQuantityButtonText}>+</Text></Pressable>
          </View>
        </View>
        {selected.demo ? <Text style={s.demoDetail}>DEMO LISTING — product, seller and price are illustrative only.</Text> : null}
        <Text style={s.detailDescription}>{selected.description || "No product description has been provided."}</Text>
        <ProductReviews productId={selected.id} />
        <AppButton label="Message seller" variant="outline" fullWidth onPress={() => {
          if (selected.demo) { Alert.alert("Demo listing", "Messaging is available for live listings only."); return; }
          setMessageProductId(selected.id);
          setSelected(null);
          setTab("Messages");
        }} />
        <AppButton label="Show product QR code" variant="outline" fullWidth onPress={() => { setSelected(null); setQrProduct(selected); setTab("QR"); }} />
        
        <Pressable style={s.reportButton} onPress={() => {
          Alert.alert("Report this listing","Send a report to the Malawi Market moderation team?",[
            {text:"Cancel",style:"cancel"},
            {text:"Submit report",onPress:async()=>{
              const {data:{user}}=await supabase.auth.getUser();
              if(!user){Alert.alert("Sign in required","Sign in before reporting a listing.");return;}
              const {error}=await supabase.from("market_reports").insert({reporter_user_id:user.id,target_type:"product",target_id:selected.id,reason:"Suspicious or misleading listing"});
              if(error)Alert.alert("Report failed",error.message);else Alert.alert("Report submitted","The moderation team will review this listing.");
            }}
          ]);
        }}><Text style={s.reportText}>Report this listing</Text></Pressable>
      </View>
    </ScrollView>
    <View style={[s.detailActionBar,{backgroundColor:palette.surface,borderColor:palette.border}]}><AppButton label="Add to cart" variant="secondary" style={{flex:1,alignSelf:"stretch"}} disabled={selected.stock_quantity<=0||!!selected.demo} onPress={()=>addToCart(selected.id,selectedQuantity)} /><AppButton label="Buy now" style={{flex:1,alignSelf:"stretch"}} disabled={selected.stock_quantity<=0||!!selected.demo} onPress={()=>buyNow(selected.id,selectedQuantity)} /></View>
    </View>
    : tab === "Home" || tab === "Search" ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:132}} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadCatalogue(true)} />}>
      
      {tab === "Search" ? <View style={[s.shopPageHeader,{backgroundColor:palette.background}]}>
        <View style={s.shopHeadingRow}>
          <View style={{flex:1}}><Text style={[s.shopTitle,{color:palette.text}]}>Shop</Text><Text style={[s.shopSubtitle,{color:palette.muted}]}>Discover great deals near you</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={()=>setTab("Account")} style={[s.shopBell,{backgroundColor:palette.surface,borderColor:palette.border}]}><MarketIcon name="notifications" size={22} color={palette.text}/>{unreadNotifications>0?<View style={s.notificationDot}/>:null}</Pressable>
        </View>
        <View style={[s.shopSearch,{backgroundColor:palette.surface,borderColor:palette.border}]}>
          <MarketIcon name="search" size={21} color={palette.text}/>
          <TextInput value={query} onChangeText={setQuery} returnKeyType="search" placeholder="Search products, brands..." placeholderTextColor={palette.muted} style={[s.homeSearchInput,{color:palette.text}]}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Open filters" onPress={()=>setFiltersExpanded(true)} style={[s.shopSearchFilter,{borderColor:palette.border}]}><MarketIcon name="sliders" size={21} color={palette.accent}/></Pressable>
        </View>
        <View style={s.shopControlsRow}>
          <Pressable onPress={()=>setFiltersExpanded(true)} style={[s.shopControlButton,{backgroundColor:palette.surface,borderColor:palette.border}]}><MarketIcon name="filter" size={19} color={palette.text}/><Text style={[s.shopControlText,{color:palette.text}]}>Filter</Text></Pressable>
          <Pressable onPress={()=>setFiltersExpanded(true)} style={[s.shopControlButton,{backgroundColor:palette.surface,borderColor:palette.border}]}><MarketIcon name="sort" size={19} color={palette.text}/><Text style={[s.shopControlText,{color:palette.text}]}>Sort: {sortBy==="relevance"?"Featured":sortBy==="price-low"?"Price: Low":sortBy==="price-high"?"Price: High":"Name"}</Text><Text style={{color:palette.text,fontSize:18}}>⌄</Text></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shopCategoryRow}>
          {[{id:"all",name:"All",icon:"all-products"},{id:"phones",name:"Phones",icon:"smartphone"},{id:"fashion",name:"Fashion",icon:"fashion"},{id:"food",name:"Food",icon:"food"},{id:"cars",name:"Cars",icon:"car"},{id:"jobs",name:"Jobs",icon:"jobs"}].map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:category===item.id}} onPress={()=>setCategory(item.id)} style={[s.homeCategoryPill,category===item.id&&s.homeCategoryPillActive]}><MarketIcon name={item.icon} size={20} color={category===item.id?"#FFFFFF":palette.text}/><Text style={[s.homeCategoryText,{color:category===item.id?"#FFFFFF":palette.text},category===item.id&&s.homeCategoryTextActive]}>{item.name}</Text></Pressable>)}
        </ScrollView>
      </View> : null}
      {tab === "Home" ? <>
        <View style={s.referenceHeader}>
          <View style={s.referenceBrandRow}>
            <Image source={require("./assets/logo.png")} style={s.referenceLogo} resizeMode="contain"/>
            <Text style={s.referenceBrand}>Malawi Market</Text>
          </View>
          <Text style={s.referenceTagline}>Let's Go shopping</Text>
          <View style={s.referenceSearch}>
            <MarketIcon name="search" size={21} color="#858585"/>
            <TextInput value={query} onChangeText={setQuery} onSubmitEditing={()=>setTab("Search")} returnKeyType="search" placeholder="Search products, shops, jobs..." placeholderTextColor="#858585" style={s.referenceSearchInput}/>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open cart, ${cart.length} items`} onPress={()=>{setCartView("cart");setTab("Cart");}} style={s.homeCartAction}>
              <MarketIcon name="cart" size={21} color="#202124"/>{cart.length>0?<Text style={s.homeCartCount}>{cart.length}</Text>:null}
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.homeCategoryRow}>
            {[{id:"all",name:"All",icon:"all-products"},{id:"phones",name:"Phones",icon:"smartphone"},{id:"fashion",name:"Fashion",icon:"fashion"},{id:"food",name:"Food",icon:"food"},{id:"cars",name:"Cars",icon:"car"},{id:"jobs",name:"Jobs",icon:"jobs"}].map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:category===item.id}} onPress={()=>{setCategory(item.id);if(item.id!=="all")setTab("Search");}} style={[s.homeCategoryPill,category===item.id&&s.homeCategoryPillActive]}><MarketIcon name={item.icon} size={17} color={category===item.id?"#FFFFFF":"#252525"}/><Text style={[s.homeCategoryText,category===item.id&&s.homeCategoryTextActive]}>{item.name}</Text></Pressable>)}
          </ScrollView>
        </View>
        <View style={s.promoCarousel}>
          <ScrollView showsVerticalScrollIndicator={false} ref={promoScrollRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={event=>setPromoIndex(Math.round(event.nativeEvent.contentOffset.x/promoPageWidth))}>
            {promoSlides.map((slide,index)=><Pressable key={slide.id} style={[s.promoBanner,{width:promoPageWidth,backgroundColor:"transparent"}]} onPress={()=>{}}>
              <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}><Defs><LinearGradient id="marketPromoGradient" x1="0" y1="1" x2="1" y2="0"><Stop offset="0" stopColor="#FF7A00"/><Stop offset="0.55" stopColor="#F97316"/><Stop offset="1" stopColor="#EA580C"/></LinearGradient></Defs><Rect width="100" height="100" fill="url(#marketPromoGradient)"/></Svg>
              <View style={s.promoCopy}>
                <Text style={s.promoKicker}>{slide.kicker}</Text>
                <Text style={s.promoTitle}>{slide.title}</Text>
                <Text style={s.promoSub}>{slide.body}</Text>
                <AppButton label="Shop Now" variant="hero" compact rightIcon={<Text style={{color:"#FFFFFF",fontSize:18,fontWeight:"800"}}>›</Text>} onPress={()=>{if(slide.product)setQuery(slide.product.title);setTab("Search");}} />
              </View>
              <View style={s.promoVisual}><View style={s.promoVisualHalo}/><Image source={{uri:slide.product?productImage(slide.product)||mockProductImage(slide.product):"https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=700&q=82"}} style={s.promoProductImage} resizeMode="cover"/><View style={s.promoProductTag}><Text style={s.promoProductTagText}>"SHOP NOW"</Text></View></View>
            </Pressable>)}
          </ScrollView>
          <View style={s.promoDots}>{promoSlides.map((slide,index)=><Pressable key={slide.id} accessibilityRole="button" accessibilityLabel={"Show promotion "+(index+1)} onPress={()=>{setPromoIndex(index);promoScrollRef.current?.scrollTo({x:index*promoPageWidth,animated:true});}} style={[s.promoDot,index===promoIndex&&s.promoDotActive]}/>)}</View>
        </View>
        {adPlacement("homepage")}
      </> : null}
      {tab === "Home" ? <>
        <View style={s.sectionHead}><Text style={[s.sectionTitle,{color:palette.text}]}>Featured near you</Text><Pressable onPress={()=>setTab("Search")}><Text style={s.viewAll}>See all  →</Text></Pressable></View>
        <View style={s.homeFeaturedGrid}>{(products.filter(item=>item.is_featured).length?products.filter(item=>item.is_featured):products).slice(0,4).map(item=><View key={item.id} style={s.homeFeaturedCell}>{productCard({item})}</View>)}</View>
        <View style={s.sectionHead}><Text style={[s.sectionTitle,{color:palette.text}]}>Top businesses</Text><Pressable onPress={()=>setTab("Explore")}><Text style={s.viewAll}>See all  →</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.homeBusinessRow}>
          {Array.from(new Map(products.filter(item=>item.seller?.name).map(item=>[item.seller!.name,item.seller!] as const)).values()).slice(0,8).map((seller,index)=><Pressable key={seller.slug||seller.name} style={s.homeBusinessItem} onPress={()=>{setQuery(seller.name);setTab("Search");}}><View style={[s.homeBusinessLogo,{backgroundColor:["#FFF0E5","#EAF1FF","#E5F6EC","#F2EAFE","#FFF4D9"][index%5]}]}><Text style={s.homeBusinessInitial}>{seller.name.trim().charAt(0).toUpperCase()}</Text></View><Text numberOfLines={2} style={[s.homeBusinessName,{color:palette.text}]}>{seller.name}</Text></Pressable>)}
          {products.filter(item=>item.seller?.name).length===0?<Text style={s.homeBusinessEmpty}>Local businesses will appear here as sellers publish products.</Text>:null}
        </ScrollView>
      </> : null}
      {tab === "Search" ? <>
        <Modal visible={filtersExpanded} transparent animationType="slide" onRequestClose={()=>setFiltersExpanded(false)}>
          <View style={s.filterModalOverlay}>
            <Pressable style={s.filterBackdrop} onPress={()=>setFiltersExpanded(false)}/>
            <View style={[s.filterSheet,{backgroundColor:palette.surface}]}>
              <View style={s.filterSheetHeader}>
                <Text style={[s.filterSheetTitle,{color:palette.text}]}>Filter products</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close filters" onPress={()=>setFiltersExpanded(false)} style={s.filterClose}><Text style={{fontSize:23,color:palette.muted}}>×</Text></Pressable>
              </View>
              <Text style={[s.filterHeading,{color:palette.text}]}>Sort by</Text>
              <View style={s.filterRow}>{[["relevance","Featured"],["price-low","Price: low to high"],["price-high","Price: high to low"],["name","Name"]].map(([v,label])=><AppButton key={v} label={label} variant={sortBy===v?"chipActive":"chip"} compact onPress={()=>setSortBy(v)} />)}</View>
              <Text style={[s.filterHeading,{color:palette.text}]}>Condition</Text>
              <View style={s.filterRow}>{[["all","Any"],["new","New"],["used","Used"],["refurbished","Refurbished"]].map(([v,label])=><AppButton key={v} label={label} variant={conditionFilter===v?"chipActive":"chip"} compact onPress={()=>setConditionFilter(v)} />)}</View>
              <Text style={[s.filterHeading,{color:palette.text}]}>Price range (MK)</Text>
              <View style={s.filterInputRow}>
                <TextInput value={priceMin} onChangeText={setPriceMin} keyboardType="number-pad" placeholder="Minimum" placeholderTextColor={palette.muted} style={[s.filterInput,{color:palette.text,borderColor:palette.border}]}/>
                <TextInput value={priceMax} onChangeText={setPriceMax} keyboardType="number-pad" placeholder="Maximum" placeholderTextColor={palette.muted} style={[s.filterInput,{color:palette.text,borderColor:palette.border}]}/>
              </View>
              <Text style={[s.filterHeading,{color:palette.text}]}>Location</Text>
              <TextInput value={locationFilter} onChangeText={setLocationFilter} placeholder="Town or city" placeholderTextColor={palette.muted} style={[s.filterInput,{color:palette.text,borderColor:palette.border,width:"100%"}]}/>
              <View style={s.filterSheetActions}>
                <Pressable onPress={()=>{setSortBy("relevance");setConditionFilter("all");setPriceMin("");setPriceMax("");setLocationFilter("");}} style={s.filterReset}><Text style={s.filterResetText}>Reset</Text></Pressable>
                <Pressable onPress={()=>setFiltersExpanded(false)} style={s.filterApply}><Text style={s.filterApplyText}>Show {filtered.length} results</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </> : null}
      {tab === "Search" ? (loading ? <MarketSkeleton variant="grid"/> : filtered.length ? <FlatList showsVerticalScrollIndicator={false} data={filtered} renderItem={({item})=>productCard({item,showAddToCart:false})} keyExtractor={p=>p.id} numColumns={2} scrollEnabled={false} columnWrapperStyle={[s.productRow,{gap:10}]} contentContainerStyle={{paddingHorizontal:horizontalGutter}}/> : emptyCatalogue) : loading ? <MarketSkeleton variant="home"/> : products.length===0 ? emptyCatalogue : null}
    </ScrollView>
    : tab === "Cart" ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
      <Text style={s.pageTitle}>{marketText(language,"Your cart")}</Text>
      <View style={s.cartTabs}>
        <Pressable accessibilityRole="tab" accessibilityState={{selected:cartView==="cart"}} onPress={()=>setCartView("cart")} style={[s.cartTab,cartView==="cart"&&s.cartTabActive]}><MarketIcon name="cart" size={17} color={cartView==="cart"?"#FFFFFF":"#5F6368"}/><Text style={[s.cartTabText,cartView==="cart"&&s.cartTabTextActive]}>My Cart ({cart.length})</Text></Pressable>
        <Pressable accessibilityRole="tab" accessibilityState={{selected:cartView==="wishlist"}} onPress={()=>setCartView("wishlist")} style={[s.cartTab,cartView==="wishlist"&&s.cartTabActive]}><MarketIcon name="wishlist" size={17} color={cartView==="wishlist"?"#FFFFFF":"#5F6368"}/><Text style={[s.cartTabText,cartView==="wishlist"&&s.cartTabTextActive]}>Wishlist ({savedProducts.length})</Text></Pressable>
      </View>
      {cartView==="wishlist" ? (savedProducts.length ? <FlatList showsVerticalScrollIndicator={false} data={savedProducts} renderItem={productCard} keyExtractor={p=>p.id} numColumns={gridColumns} scrollEnabled={false} columnWrapperStyle={[s.productRow,{gap:horizontalGutter}]} contentContainerStyle={{paddingHorizontal:horizontalGutter}}/> : <View style={s.wishlistEmpty}><View style={s.wishlistHeart}><MarketIcon name="wishlist" size={34} color="#F97316" filled/></View><Text style={s.wishlistTitle}>Your wishlist is empty</Text><Text style={s.wishlistSubtitle}>Save products to compare and decide what you want to order later.</Text><AppButton label="Browse Marketplace" onPress={()=>setTab("Search")} /></View>) : (cartProducts.length === 0 ? <Text style={s.empty}>Your cart is empty. Explore products and add something you like.</Text> :
        <>{cartProducts.map(({product:p,quantity},index) => <View key={p.id} style={s.cartRow}>
          {(productImage(p)||mockProductImage(p)) ? <Image source={{uri:productImage(p)||mockProductImage(p)}} style={s.cartImage} resizeMode="cover"/> : <View style={[s.cartImage,s.imagePlaceholder]}/>}
          <View style={{flex:1}}><Text style={s.productName}>{p.title}</Text><Text style={s.price}>{money(p.price_mwk)}</Text><Text style={s.seller}>Quantity: {quantity}</Text>
            <View style={{flexDirection:"row",alignItems:"center",gap:12,marginTop:7}}>
              <Pressable onPress={()=>updateCart(v=>{const i=v.indexOf(p.id);if(i<0)return v;const copy=[...v];copy.splice(i,1);return copy;})} style={s.qtyButton}><Text style={s.qtyText}>−</Text></Pressable>
              <Text style={s.qtyText}>{quantity}</Text>
              <Pressable onPress={()=>addToCart(p.id)} style={s.qtyButton}><Text style={s.qtyText}>+</Text></Pressable>
            </View>
          </View>
          <Pressable onPress={() => updateCart(v => v.filter(id=>id!==p.id))}><Text style={{color:"#c44",padding:8}}>Remove</Text></Pressable>
        </View>)}
        <Text style={s.total}>Subtotal: {money(cartTotal)}</Text>
        <AppButton label={marketText(language,"Proceed to secure checkout")} fullWidth onPress={()=>{if(cartProducts.some(item=>item.product.demo)){Alert.alert("Demo preview only","Remove demo products from your cart before starting a real checkout.");return;}setCheckout(true);}} />
        <Text style={s.detailDescription}>Checkout uses OneKhusa. Payment is only confirmed after a verified provider notification.</Text>
        </>)}
    </ScrollView>
    : tab === "QR" ? <QRToolsScreen products={products.filter(item => !item.demo)} initialProduct={qrProduct && !qrProduct.demo ? qrProduct : null} onProductChange={product => setQrProduct(product ? products.find(item => item.id === product.id) ?? null : null)} onScan={handleQrScan} onBack={() => { setTab("Home"); setQrProduct(null); }} />
    : tab === "Messages" ? <MessagesScreen initialProductId={messageProductId} onInitialProductHandled={clearMessageProduct} />
    : tab === "Explore" ? <ExploreScreens language={language} theme={appearance.theme} accentColor={appearance.accentColor} onHardwareBack={() => setTab("Home")} /> : <AccountScreens language={language} initialScreen={accountInitialScreen} onHardwareBack={() => setTab("Home")} onLanguageChange={setLanguage} passwordRecovery={passwordRecovery} onPasswordRecoveryComplete={()=>setPasswordRecovery(false)} onAppearanceChange={(theme,accentColor)=>setAppearance({theme,accentColor})} onDataSaverChange={setDataSaver} />}
    {!selected ? <Svg pointerEvents="none" width="100%" height={24} viewBox="0 0 100 24" preserveAspectRatio="none" style={{position:"absolute",left:0,right:0,bottom:Platform.OS==="android"?100:76,zIndex:1}}><Defs><LinearGradient id="bottomScrollFade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={darkMode?"#202124":"#FAF8F5"} stopOpacity="0"/><Stop offset="1" stopColor={darkMode?"#202124":"#FAF8F5"} stopOpacity="0.96"/></LinearGradient></Defs><Rect width="100" height="24" fill="url(#bottomScrollFade)"/></Svg> : null}
    {!selected ? nav : null}
    </View>
  </SafeAreaView>;
}


const s = StyleSheet.create({
 detailQuantityRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:18,paddingVertical:10},detailQuantityLabel:{fontSize:14,fontWeight:"700"},detailQuantityControls:{flexDirection:"row",alignItems:"center",gap:18},detailQuantityButton:{width:36,height:36,borderRadius:18,borderWidth:1,borderColor:"#E5E7EB",alignItems:"center",justifyContent:"center",backgroundColor:"#FFFFFF"},detailQuantityButtonText:{fontSize:20,fontWeight:"700",color:"#F97316"},detailQuantityValue:{fontSize:16,fontWeight:"800",minWidth:16,textAlign:"center"},
 searchPageHeader:{paddingHorizontal:16,paddingTop:14,paddingBottom:10,borderBottomWidth:1},searchPageTitle:{fontSize:22,fontWeight:"900",letterSpacing:-.5},searchClear:{paddingHorizontal:8,paddingVertical:4},
 shopPageHeader:{paddingHorizontal:16,paddingTop:18,paddingBottom:8},shopHeadingRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:16},shopTitle:{fontSize:36,lineHeight:42,fontWeight:"800",letterSpacing:-1.1},shopSubtitle:{fontSize:15,marginTop:2},shopBell:{width:58,height:58,borderRadius:29,borderWidth:1,alignItems:"center",justifyContent:"center",position:"relative"},shopSearch:{height:58,borderRadius:18,borderWidth:1,paddingLeft:16,paddingRight:8,flexDirection:"row",alignItems:"center",gap:12},shopSearchFilter:{width:48,height:46,borderRadius:13,borderWidth:1,alignItems:"center",justifyContent:"center"},shopControlsRow:{flexDirection:"row",justifyContent:"space-between",gap:12,marginTop:16,marginBottom:16},shopControlButton:{minHeight:48,borderRadius:16,borderWidth:1,paddingHorizontal:14,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9},shopControlText:{fontSize:14,fontWeight:"700"},shopCategoryRow:{gap:9,paddingBottom:6},
 safe:{flex:1,backgroundColor:"#FAF8F5"},topStrip:{backgroundColor:"#f36f21",paddingVertical:6,alignItems:"center"},stripText:{color:"#fff",fontSize:9,fontWeight:"800",letterSpacing:1},
 header:{height:62,paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:"#fff"},brand:{fontSize:23,fontWeight:"700",color:"#202124",letterSpacing:-.8},tagline:{fontSize:11,color:"#4b5563",marginTop:0},
 cartIcon:{padding:10},cartCount:{position:"absolute",right:0,top:0,backgroundColor:"#ef7b25",color:"#fff",fontSize:10,fontWeight:"bold",borderRadius:10,minWidth:18,textAlign:"center",overflow:"hidden"},
 search:{height:50,borderRadius:14,backgroundColor:"#f5f5f7",borderWidth:1,borderColor:"#f0f0f2",paddingLeft:14,paddingRight:5,flexDirection:"row",alignItems:"center",gap:10,marginTop:12},searchInput:{flex:1,fontSize:14,color:"#252a31",paddingVertical:0},
 hero:{backgroundColor:"#f36f21",marginHorizontal:14,marginTop:4,borderRadius:15,padding:19,overflow:"hidden"},heroTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},heroKicker:{color:"#ffbd82",fontSize:10,fontWeight:"900",letterSpacing:1.1},heroTag:{color:"#fff",fontSize:10,fontWeight:"900",letterSpacing:2,borderWidth:1,borderColor:"#ffbf91",borderRadius:5,paddingHorizontal:8,paddingVertical:5},heroTitle:{color:"#fff",fontSize:24,lineHeight:30,fontWeight:"900",marginTop:11},heroSub:{color:"#ffffff",fontSize:13,marginTop:7,lineHeight:19},heroButton:{backgroundColor:"#ef7b25",alignSelf:"flex-start",paddingHorizontal:16,paddingVertical:12,borderRadius:8,marginTop:14},heroButtonText:{color:"#fff",fontWeight:"900",fontSize:13},
 sectionHead:{paddingHorizontal:17,marginTop:22,marginBottom:12,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},sectionTitle:{...marketType.sectionTitle,color:"#202124"},viewAll:{fontSize:13,color:"#D95F18",fontWeight:"800"},
 categoryRow:{paddingHorizontal:16,gap:11},categoryTile:{width:96,minHeight:104,backgroundColor:"#F8F9FB",borderRadius:17,padding:9,alignItems:"center",justifyContent:"center",gap:7,borderWidth:1,borderColor:"#EEF0F3"},categoryTileActive:{borderColor:"#ef7628",backgroundColor:"#ef7628"},categoryIcon:{width:44,height:44,borderRadius:12,backgroundColor:"#fff0e5",alignItems:"center",justifyContent:"center"},categoryIconActive:{backgroundColor:"#202124"},categoryIconText:{fontSize:20,fontWeight:"900",color:"#e87520"},categoryIconTextActive:{color:"#fff"},categoryText:{fontSize:12,lineHeight:16,fontWeight:"700",color:"#414b59",textAlign:"center"},categoryTextActive:{color:"#ffffff",fontWeight:"900"},
 productRow:{gap:12,marginBottom:16},card:{flex:1,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"rgba(229,231,235,0.8)",borderRadius:14,overflow:"hidden",...marketElevation.card},imageWrap:{position:"relative",padding:0,backgroundColor:"#F5F6F8"},productImage:{width:"100%",aspectRatio:1.85,backgroundColor:"#F1F3F5",borderRadius:0},imagePlaceholder:{alignItems:"center",justifyContent:"center"},imageCounter:{position:"absolute",right:14,bottom:14,backgroundColor:"rgba(17,24,39,0.78)",paddingHorizontal:11,paddingVertical:6,borderRadius:18},imageCounterText:{fontSize:11,fontWeight:"800",color:"#FFFFFF"},sellerDetailCard:{flexDirection:"row",alignItems:"center",padding:14,marginTop:14,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E8EAED",borderRadius:14},sellerDetailLabel:{fontSize:10,fontWeight:"800",letterSpacing:1,color:"#6B7280"},sellerTrustBadge:{backgroundColor:"#FFF7ED",paddingHorizontal:9,paddingVertical:6,borderRadius:14},sellerTrustText:{fontSize:9,fontWeight:"900",color:"#9A3412"},detailActionBar:{flexDirection:"row",gap:10,paddingHorizontal:14,paddingTop:12,paddingBottom:14,borderTopWidth:1,alignItems:"center"},detailSecondaryAction:{flex:1,minHeight:48,borderWidth:1,borderColor:"#F97316",borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:"#FFF7ED"},detailSecondaryText:{fontSize:13,fontWeight:"800",color:"#C2410C"},detailBuyAction:{flex:1,minHeight:48,borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:"#F97316"},detailBuyText:{fontSize:13,fontWeight:"800",color:"#FFFFFF"},placeholderText:{fontSize:12,color:"#4b5563"},badge:{position:"absolute",left:9,top:9,backgroundColor:"#10B981",color:"#fff",fontSize:11,fontWeight:"800",paddingHorizontal:8,paddingVertical:5,borderRadius:5,overflow:"hidden"},heart:{position:"absolute",right:6,top:6,backgroundColor:"#fff",width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center",elevation:2},
 cardInfo:{paddingHorizontal:10,paddingTop:8,paddingBottom:10},productName:{...marketType.cardTitle,minHeight:38},price:{...marketType.price,color:"#202124",marginTop:7},oldPrice:{fontSize:12,color:"#5b6470",textDecorationLine:"line-through"},seller:{fontSize:12,color:"#4b5563",marginTop:7},addButton:{backgroundColor:"#202124",borderRadius:999,alignItems:"center",justifyContent:"center",paddingHorizontal:10,paddingVertical:8,marginTop:9,minHeight:44},addText:{color:"#fff",fontWeight:"800",fontSize:13,letterSpacing:0},
 bottomNav:{position:"absolute",bottom:8,left:10,right:10,height:68,borderTopWidth:1,borderTopColor:"rgba(229,231,235,0.7)",backgroundColor:"rgba(255,255,255,0.92)",flexDirection:"row",justifyContent:"space-around",alignItems:"center",paddingHorizontal:5,paddingBottom:2,borderRadius:22,elevation:10,shadowColor:"#172033",shadowOpacity:0.09,shadowRadius:16,shadowOffset:{width:0,height:5}},navItem:{alignItems:"center",justifyContent:"center",flex:1,minHeight:58,paddingHorizontal:2},navIndicator:{width:24,height:3,borderRadius:3,backgroundColor:"transparent",marginBottom:5},navIndicatorActive:{backgroundColor:"#F97316"},navIcon:{fontSize:24},navLabel:{fontSize:11,fontWeight:"700",marginTop:4},
 demoNotice:{marginHorizontal:14,marginTop:8,padding:10,borderRadius:8,backgroundColor:"#fff4e9"},demoNoticeText:{fontSize:10,color:"#8b4c18",fontWeight:"700",lineHeight:15},demoDetail:{fontSize:11,color:"#9a5b20",fontWeight:"800",marginTop:10},trust:{margin:15,padding:18,backgroundColor:"#fff",borderWidth:1,borderColor:"#d9dde3",borderRadius:12},trustTitle:{fontWeight:"900",fontSize:16,color:"#252a31"},trustText:{fontSize:13,color:"#4b5563",marginTop:5,lineHeight:19},
 filterPanel:{marginHorizontal:14,marginTop:4,padding:12,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E9EDF2",borderRadius:16},filterHeading:{fontSize:13,fontWeight:"900",color:"#414b59",marginTop:5,marginBottom:6},filterRow:{flexDirection:"row",flexWrap:"wrap",gap:7,marginBottom:10},filterPill:{borderWidth:1,borderColor:"#E8EAED",borderRadius:22,paddingHorizontal:13,paddingVertical:9,minHeight:44,justifyContent:"center",backgroundColor:"#fff"},filterActive:{backgroundColor:"#f36f21",borderColor:"#f36f21"},filterText:{fontSize:12,color:"#414b59",fontWeight:"700"},page:{padding:18,paddingBottom:140},pageTitle:{...marketType.screenTitle,color:"#202124",marginBottom:18},empty:{color:"#4b5563",fontSize:15,lineHeight:23,paddingVertical:25,textAlign:"center"},emptyBox:{marginHorizontal:16,marginTop:22,padding:22,backgroundColor:"#fff",borderRadius:13,alignItems:"center"},emptyTitle:{fontSize:18,fontWeight:"900",color:"#252a31",textAlign:"center"},emptyIconBadge:{width:64,height:64,borderRadius:32,backgroundColor:"#FFF1E6",alignItems:"center",justifyContent:"center",marginBottom:14},wishlistEmpty:{flex:1,alignItems:"center",justifyContent:"center",paddingHorizontal:24,paddingTop:54,paddingBottom:40},wishlistHeart:{width:76,height:76,borderRadius:38,backgroundColor:"#FFF1E6",alignItems:"center",justifyContent:"center",marginBottom:18},wishlistTitle:{fontSize:20,fontWeight:"900",color:"#252a31",textAlign:"center"},wishlistSubtitle:{fontSize:14,lineHeight:21,color:"#687386",textAlign:"center",marginTop:8,marginBottom:18,maxWidth:270},filterTrigger:{minHeight:42,flexDirection:"row",alignItems:"center",gap:9},filterTriggerText:{fontSize:13,fontWeight:"800"},filterTriggerMeta:{fontSize:11,flex:1},filterModalOverlay:{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(17,24,39,0.38)"},filterBackdrop:{...StyleSheet.absoluteFillObject},filterSheet:{paddingHorizontal:18,paddingTop:18,paddingBottom:28,borderTopLeftRadius:24,borderTopRightRadius:24,maxHeight:"82%"},filterSheetHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:10},filterSheetTitle:{fontSize:20,fontWeight:"800"},filterClose:{width:44,height:44,alignItems:"center",justifyContent:"center"},filterInputRow:{flexDirection:"row",gap:10},filterInput:{flex:1,height:48,borderWidth:1,borderRadius:12,paddingHorizontal:13,backgroundColor:"transparent"},filterSheetActions:{flexDirection:"row",alignItems:"center",gap:12,marginTop:20},filterReset:{minHeight:48,minWidth:88,borderRadius:12,borderWidth:1,borderColor:"#E8EAED",alignItems:"center",justifyContent:"center"},filterResetText:{fontWeight:"800",color:"#5F6368"},filterApply:{flex:1,minHeight:48,borderRadius:12,backgroundColor:"#F97316",alignItems:"center",justifyContent:"center"},filterApplyText:{color:"#FFFFFF",fontWeight:"800"},outlineButton:{marginTop:12,borderWidth:1.5,borderColor:"#155EEF",paddingHorizontal:18,paddingVertical:13,borderRadius:11,minHeight:48,justifyContent:"center"},outlineText:{fontSize:14,color:"#155EEF",fontWeight:"800"},loading:{padding:35,alignItems:"center",gap:10},loadingText:{fontSize:13,color:"#777"},
 cartTabs:{flexDirection:"row",gap:8,marginHorizontal:16,marginTop:10,marginBottom:12,padding:4,borderRadius:14,backgroundColor:"#F1F2F4"},cartTab:{flex:1,minHeight:42,borderRadius:11,alignItems:"center",justifyContent:"center",paddingHorizontal:10},cartTabActive:{backgroundColor:"#FFFFFF",elevation:1,shadowColor:"#000",shadowOpacity:0.06,shadowRadius:4,shadowOffset:{width:0,height:1}},cartTabText:{fontSize:13,fontWeight:"700",color:"#5F6368"},cartTabTextActive:{color:"#202124",fontWeight:"900"},messagePage:{flex:1,alignItems:"center",justifyContent:"center",paddingHorizontal:28,paddingBottom:90},messageIcon:{width:76,height:76,borderRadius:38,backgroundColor:"#FFF1E6",alignItems:"center",justifyContent:"center",marginBottom:18},
 cartRow:{flexDirection:"row",alignItems:"center",gap:10,borderBottomWidth:1,borderColor:"#eee",paddingVertical:12},cartImage:{width:72,height:72,borderRadius:9,backgroundColor:"#f3f4f6"},qtyButton:{width:32,height:32,borderRadius:8,backgroundColor:"#fff1e5",alignItems:"center",justifyContent:"center"},qtyText:{fontSize:14,fontWeight:"900",color:"#252a31"},total:{fontSize:18,fontWeight:"900",color:"#252a31",marginTop:20,textAlign:"right"},
 back:{padding:16},backText:{color:"#ef7b25",fontWeight:"900"},detailImage:{width:"100%",height:320,backgroundColor:"#f3f4f6",borderRadius:20,overflow:"hidden"},detailTitle:{fontSize:24,fontWeight:"800",color:"#202124",letterSpacing:-.4,lineHeight:30},priceLarge:{fontSize:27,fontWeight:"900",color:"#ef7b25",marginTop:12},detailMeta:{fontSize:12,color:"#4b5563",marginTop:9},detailDescription:{fontSize:14,color:"#4b5563",lineHeight:22,marginTop:18},primaryButton:{backgroundColor:"#F97316",paddingHorizontal:18,paddingVertical:14,borderRadius:14,alignItems:"center",marginTop:20,minHeight:50,justifyContent:"center",elevation:1},primaryText:{color:"#fff",fontWeight:"800",fontSize:15},reportButton:{alignItems:"center",padding:14,marginTop:8},reportText:{color:"#a33",fontWeight:"800",fontSize:12},
 adCard:{marginHorizontal:16,marginTop:12,backgroundColor:"#fff",borderWidth:1,borderColor:"#eadfd6",borderRadius:14,overflow:"hidden",flexDirection:"row",minHeight:112},adImage:{width:104,minHeight:112,backgroundColor:"#f2f2f2"},adCopy:{flex:1,padding:11,justifyContent:"center"},adLabel:{fontSize:12,color:"#A45A24",fontWeight:"900",letterSpacing:.6},adTitle:{fontSize:15,color:"#252a31",fontWeight:"900",marginTop:5},adBody:{fontSize:13,color:"#5b6470",marginTop:5,lineHeight:18},adLink:{fontSize:13,color:"#155EEF",fontWeight:"900",marginTop:7},
 homeTop:{paddingHorizontal:16,paddingTop:10,paddingBottom:8,backgroundColor:"#FAF8F5"},
 homeBrandRow:{minHeight:58,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 homeLogoWrap:{width:92,height:72,alignItems:"center",justifyContent:"center",position:"relative"},homeLogoGlow:{position:"absolute",width:72,height:58,borderRadius:30,backgroundColor:"#FCE6D6",opacity:.8},homeLogo:{width:88,height:68},
 homeActions:{flexDirection:"row",alignItems:"center",gap:12},
 homeAction:{width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center",position:"relative"},
 homeAvatar:{backgroundColor:"#f3eee9"},
 notificationDot:{position:"absolute",right:8,top:7,width:10,height:10,borderRadius:5,backgroundColor:"#e84632",borderWidth:1.5,borderColor:"#fffaf5"},
 homeGreeting:{fontSize:23,lineHeight:29,fontWeight:"700",color:"#202124",letterSpacing:-.4,marginTop:8},
 homeWelcome:{fontSize:14,color:"#5F6368",marginTop:4,marginBottom:0},homeWelcomeRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:4,marginBottom:14,gap:8},locationPill:{flexDirection:"row",alignItems:"center",gap:4,backgroundColor:"#FFF7ED",paddingHorizontal:9,paddingVertical:5,borderRadius:14,maxWidth:"48%"},locationPillText:{fontSize:11,fontWeight:"700",color:"#9A3412"},quickAccessRow:{flexDirection:"row",backgroundColor:"#FFFFFF",marginHorizontal:14,marginTop:14,paddingVertical:12,paddingHorizontal:5,borderRadius:16,borderWidth:1,borderColor:"#E8EAED"},quickAccessItem:{flex:1,minWidth:0,alignItems:"center",justifyContent:"center",gap:6,minHeight:58},quickAccessIcon:{width:42,height:42,borderRadius:12,backgroundColor:"#FFF7ED",alignItems:"center",justifyContent:"center"},quickAccessLabel:{fontSize:10,fontWeight:"700",color:"#5F6368",textAlign:"center"},productLocation:{fontSize:11,color:"#6B7280",marginTop:3},
 homeSearch:{height:48,borderRadius:14,backgroundColor:"#fff",borderWidth:1,borderColor:"#E8EAED",paddingLeft:14,paddingRight:6,flexDirection:"row",alignItems:"center",gap:10,elevation:0,shadowOpacity:0},
 homeSearchInput:{flex:1,fontSize:14,color:"#252a31",paddingVertical:0},
 homeFilter:{width:44,height:44,borderRadius:11,backgroundColor:"#FFF7ED",alignItems:"center",justifyContent:"center"},
 marketHeader:{backgroundColor:"#ffffff",paddingHorizontal:20,paddingTop:8,paddingBottom:16,borderBottomWidth:1,borderBottomColor:"#d9dde3"},marketHeaderTop:{height:56,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},marketEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.5,color:"#4b5563",marginBottom:2},headerAction:{width:46,height:46,borderRadius:16,backgroundColor:"#fff5ed",borderWidth:1,borderColor:"#ffeadb",alignItems:"center",justifyContent:"center"},searchGlyph:{fontSize:22,color:"#666",width:22,textAlign:"center"},searchAction:{backgroundColor:"#ef7628",paddingHorizontal:17,paddingVertical:11,borderRadius:12},searchActionText:{color:"#fff",fontSize:13,fontWeight:"900"},locationLine:{flexDirection:"row",justifyContent:"space-between",marginTop:10,paddingHorizontal:2},locationText:{fontSize:10,color:"#4b5563",fontWeight:"700"},promoCarousel:{marginTop:13},promoBanner:{minHeight:150,borderRadius:18,paddingHorizontal:14,paddingVertical:10,flexDirection:"row",overflow:"hidden",justifyContent:"space-between",alignItems:"center"},promoCopy:{flex:1,paddingRight:5,zIndex:2},promoVisual:{width:"36%",height:166,alignItems:"center",justifyContent:"center",position:"relative"},promoVisualHalo:{position:"absolute",width:122,height:122,borderRadius:61,backgroundColor:"rgba(255,255,255,0.18)"},promoProductImage:{width:104,height:118,borderRadius:14,borderWidth:3,borderColor:"rgba(255,255,255,0.85)",transform:[{rotate:"5deg"}]},promoProductTag:{position:"absolute",bottom:1,right:-2,backgroundColor:"#FFFFFF",paddingHorizontal:9,paddingVertical:6,borderRadius:9,elevation:3},promoProductTagText:{fontSize:11,color:"#202938",fontWeight:"900",letterSpacing:.6},promoDots:{flexDirection:"row",justifyContent:"center",alignItems:"center",gap:7,marginTop:10},promoDot:{width:7,height:7,borderRadius:4,backgroundColor:"#D5D9E0"},promoDotActive:{width:22,backgroundColor:"#155EEF"},heroOrbLarge:{position:"absolute",width:230,height:230,borderRadius:115,right:-65,top:-95,backgroundColor:"#d95f18",borderWidth:1,borderColor:"#ffad76"},heroOrbSmall:{position:"absolute",width:145,height:145,borderRadius:73,right:12,bottom:-92,backgroundColor:"#e66b20",borderWidth:1,borderColor:"#ffad76"},promoKicker:{fontSize:12,color:"#ffffff",fontWeight:"900",letterSpacing:1.2},promoTitle:{fontSize:21,lineHeight:25,fontWeight:"900",color:"#ffffff",marginTop:9,maxWidth:230,letterSpacing:-.7},promoSub:{fontSize:13,lineHeight:18,color:"#ffffff",marginTop:7,maxWidth:230},promoButton:{alignSelf:"flex-start",backgroundColor:"#202124",paddingHorizontal:14,paddingVertical:8,borderRadius:18,marginTop:10,minHeight:38,justifyContent:"center"},promoButtonText:{color:"#FFFFFF",fontSize:12,fontWeight:"800",letterSpacing:.1},shortcutRow:{flexDirection:"row",justifyContent:"space-around",backgroundColor:"#fff",marginTop:14,paddingVertical:15,borderRadius:15,marginHorizontal:16,borderWidth:1,borderColor:"#d9dde3",elevation:0,shadowColor:"#182b45",shadowOpacity:0,shadowRadius:0,shadowOffset:{width:0,height:0}},shortcut:{alignItems:"center",flex:1},shortcutIcon:{width:45,height:45,borderRadius:14,backgroundColor:"#fff2e9",alignItems:"center",justifyContent:"center"},shortcutGlyph:{fontSize:23,color:"#ed6b1b",fontWeight:"800"},shortcutLabel:{fontSize:12,color:"#3c424a",fontWeight:"700",marginTop:7},sectionHint:{fontSize:13,color:"#687386",marginTop:4},featuredRow:{paddingHorizontal:12,gap:10},featuredCard:{width:164,backgroundColor:"#fff",borderRadius:18,padding:10,borderWidth:1,borderColor:"#d9dde3",elevation:2,shadowColor:"#252a31",shadowOpacity:0.055,shadowRadius:10,shadowOffset:{width:0,height:4}},featuredImage:{width:"100%",height:144,backgroundColor:"#f3f4f6",borderRadius:12},featuredName:{fontSize:13,color:"#343a42",fontWeight:"700",lineHeight:18,marginTop:8,minHeight:36},featuredPrice:{fontSize:16,color:"#222831",fontWeight:"900",marginTop:5},featuredSeller:{fontSize:12,color:"#16845b",fontWeight:"700",marginTop:4},

 brandLockup:{flexDirection:"row",alignItems:"center",gap:9},brandLogo:{width:49,height:49,borderRadius:12},
  referenceHeader:{paddingHorizontal:16,paddingTop:12,paddingBottom:12,backgroundColor:"#FFF9F3",borderBottomLeftRadius:0,borderBottomRightRadius:0,overflow:"hidden"},referenceHeaderTop:{flexDirection:"row",alignItems:"center",justifyContent:"flex-end",minHeight:48},deliveryLocation:{flexDirection:"row",alignItems:"center",gap:9,flex:1},deliveryEyebrow:{fontSize:11,color:"#75675E",fontWeight:"500"},deliveryCity:{fontSize:15,color:"#252525",fontWeight:"800",marginTop:1},referenceHeaderAction:{width:38,height:40,alignItems:"center",justifyContent:"center"},referenceAvatar:{width:40,height:40,borderRadius:20,backgroundColor:"#FFF0E5",alignItems:"center",justifyContent:"center",marginLeft:5},referenceBrandRow:{flexDirection:"row",alignItems:"center",marginTop:8,gap:5},referenceLogo:{width:38,height:38},referenceBrand:{fontSize:31,lineHeight:38,fontWeight:"900",letterSpacing:-1,color:"#762D08"},referenceTagline:{fontSize:13,color:"#3F3832",fontWeight:"600",fontStyle:"italic",marginBottom:13},referenceSearch:{height:54,backgroundColor:"#FFFFFF",borderRadius:28,paddingLeft:16,paddingRight:9,flexDirection:"row",alignItems:"center",gap:9,elevation:0,borderWidth:1,borderColor:"#E8EAED"},referenceSearchInput:{flex:1,fontSize:13,color:"#252a31",paddingVertical:0},homeCartAction:{width:38,height:38,borderRadius:19,alignItems:"center",justifyContent:"center",position:"relative"},homeCartCount:{position:"absolute",right:-2,top:-2,minWidth:17,height:17,paddingHorizontal:4,borderRadius:9,backgroundColor:"#F26B1D",color:"#FFFFFF",fontSize:9,fontWeight:"900",textAlign:"center",overflow:"hidden"},homeCategoryRow:{paddingHorizontal:0,paddingTop:13,paddingBottom:2,gap:8},homeCategoryPill:{minHeight:42,paddingHorizontal:13,borderRadius:22,borderWidth:1,borderColor:"#E7DED7",backgroundColor:"#FFFFFF",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7},homeCategoryPillActive:{backgroundColor:"#171717",borderColor:"#171717"},homeCategoryText:{fontSize:13,fontWeight:"600",color:"#252525"},homeCategoryTextActive:{color:"#FFFFFF"},homeFeaturedGrid:{flexDirection:"row",flexWrap:"wrap",paddingHorizontal:14,gap:10},homeFeaturedCell:{width:"48.5%",minWidth:0},homeBusinessRow:{paddingHorizontal:16,gap:17,paddingBottom:8},homeBusinessItem:{width:76,alignItems:"center",gap:7},homeBusinessLogo:{width:58,height:58,borderRadius:29,alignItems:"center",justifyContent:"center"},homeBusinessInitial:{fontSize:23,fontWeight:"900",color:"#E85A24"},homeBusinessName:{fontSize:11,lineHeight:14,textAlign:"center",fontWeight:"600"},homeBusinessEmpty:{fontSize:12,color:"#777",paddingVertical:20},categoryGrid:{flexDirection:"row",flexWrap:"wrap",paddingHorizontal:13,rowGap:12,marginTop:0},categoryGridItem:{width:"25%",alignItems:"center",justifyContent:"center",gap:5},categoryGridIcon:{width:61,height:61,borderRadius:18,backgroundColor:"#FFF0E5",alignItems:"center",justifyContent:"center"},categoryGridLabel:{fontSize:12,fontWeight:"700",color:"#292929"},flashTimer:{fontSize:10,fontWeight:"800",color:"#FFFFFF",backgroundColor:"#F26B1D",paddingHorizontal:8,paddingVertical:5,borderRadius:12,overflow:"hidden",marginRight:"auto"},flashRow:{paddingHorizontal:14,gap:10,paddingBottom:3},flashCard:{width:145,backgroundColor:"#FFFFFF",borderRadius:13,borderWidth:1,borderColor:"#EEEEEE",padding:7},flashImageWrap:{position:"relative"},flashImage:{width:"100%",aspectRatio:1,borderRadius:9,backgroundColor:"#F3F3F3"},flashDiscount:{position:"absolute",left:4,top:4,backgroundColor:"#E84B3C",color:"#FFFFFF",fontSize:10,fontWeight:"900",paddingHorizontal:6,paddingVertical:3,borderRadius:8,overflow:"hidden"},flashHeart:{position:"absolute",right:3,top:3,width:29,height:29,borderRadius:15,backgroundColor:"rgba(255,255,255,0.94)",alignItems:"center",justifyContent:"center"},flashName:{fontSize:12,fontWeight:"700",color:"#292929",marginTop:7},flashPrice:{fontSize:14,fontWeight:"900",color:"#F26B1D",marginTop:4},recommendedList:{paddingHorizontal:14,gap:8},recommendedRow:{minHeight:91,backgroundColor:"#FFFFFF",borderRadius:13,borderWidth:1,borderColor:"#EEEEEE",padding:7,flexDirection:"row",alignItems:"center",gap:9},recommendedImage:{width:76,height:76,borderRadius:9,backgroundColor:"#F2F2F2"},recommendedCopy:{flex:1,minWidth:0},recommendedName:{fontSize:13,fontWeight:"800",color:"#252525"},recommendedMeta:{fontSize:10,color:"#777777",marginTop:3},recommendedPrice:{fontSize:14,fontWeight:"900",color:"#F26B1D",marginTop:4},recommendedHeart:{padding:5},recommendedAdd:{backgroundColor:"#F26B1D",borderRadius:18,paddingHorizontal:12,paddingVertical:9},recommendedAddText:{fontSize:11,fontWeight:"900",color:"#FFFFFF"},compactFilterRow:{flexDirection:"row",gap:8,paddingHorizontal:14,paddingTop:9,paddingBottom:5},compactFilterChip:{borderWidth:1,borderColor:"#EEEEEE",backgroundColor:"#FFFFFF",borderRadius:18,paddingHorizontal:13,paddingVertical:9},compactFilterText:{fontSize:12,fontWeight:"700",color:"#444444"},
});
