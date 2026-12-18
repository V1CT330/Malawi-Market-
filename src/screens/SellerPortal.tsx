import React,{useEffect,useMemo,useRef,useState} from "react";
import {ScrollView,View,Text,TextInput,Pressable,StyleSheet,Alert,ActivityIndicator,Image,Linking,StatusBar,Modal} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {AppButton} from "../components/AppButton";
import {marketType,marketElevation} from "../theme/marketTheme";
import * as ImagePicker from "expo-image-picker";
import {supabase} from "../lib/supabase";
import {SellerKycVerification} from "../components/KycVerification";

type Seller={id:string;name:string;status:"pending"|"active"|"suspended";description?:string|null;location?:string|null;whatsapp_url?:string|null;logo_url?:string|null;banner_url?:string|null};
type Category={id:string;name:string;slug:string};
type Listing={id:string;title:string;description?:string|null;price_mwk:number;status:string;stock_quantity:number;category_id:string;condition:string;location?:string|null;images?:{id:string;image_url:string;is_primary:boolean;sort_order:number}[]};
type PickedImage={uri:string;mimeType:string;fileSize?:number};
const money=(n:number)=>"MK "+Number(n||0).toLocaleString("en-US");
const DRAFTS_KEY="@malawi-market/seller-drafts";
const cities=["Blantyre","Lilongwe","Zomba","Mzuzu","Mangochi","Balaka","Kasungu","Salima","Dedza","Mzimba"];
const slugify=(v:string)=>v.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

export function SellerPortal({onOpenDrafts,onOpenAdvertiser}:{onOpenDrafts?:()=>void;onOpenAdvertiser?:()=>void}){
 const [seller,setSeller]=useState<Seller|null>(null);const [kycStatus,setKycStatus]=useState<"none"|"pending"|"approved"|"rejected">("none");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const actionLock=useRef(false);
 const [name,setName]=useState("");const [location,setLocation]=useState("");const [productLocation,setProductLocation]=useState("");const [storeDescription,setStoreDescription]=useState("");const [productDescription,setProductDescription]=useState("");const [whatsapp,setWhatsapp]=useState("");
 const [logoUrl,setLogoUrl]=useState("");const [bannerUrl,setBannerUrl]=useState("");const [pickedLogo,setPickedLogo]=useState<PickedImage|null>(null);const [pickedBanner,setPickedBanner]=useState<PickedImage|null>(null);
 const [title,setTitle]=useState("");const [price,setPrice]=useState("");const [category,setCategory]=useState("");const [condition,setCondition]=useState("new");const [quantity,setQuantity]=useState("1");const [imageUrl,setImageUrl]=useState("");const [pickedImages,setPickedImages]=useState<PickedImage[]>([]);const [existingImages,setExistingImages]=useState<{id:string;image_url:string;is_primary:boolean;sort_order:number}[]>([]);
 const [editingId,setEditingId]=useState<string|null>(null);const [categories,setCategories]=useState<Category[]>([]);
 const [negotiable,setNegotiable]=useState(false);const [pickupAvailable,setPickupAvailable]=useState(true);const [localDelivery,setLocalDelivery]=useState(false);const [categoryPicker,setCategoryPicker]=useState(false);const [myProducts,setMyProducts]=useState<Listing[]>([]);const [orderItems,setOrderItems]=useState<any[]>([]);const [showListingForm,setShowListingForm]=useState(false);
 const load=async()=>{
  setLoading(true);
  try{
   const [{data:{user},error:userError},{data:cats,error:catError}]=await Promise.all([supabase.auth.getUser(),supabase.from("market_categories").select("id,name,slug").eq("is_active",true).order("sort_order")]);
   if(userError)throw userError;if(catError)throw catError;setCategories((cats??[]) as Category[]);
   if(user){
    const {data:profile,error}=await supabase.from("market_sellers").select("id,name,status,description,location,whatsapp_url,logo_url,banner_url").eq("auth_user_id",user.id).maybeSingle();
    if(error)throw error;setSeller(profile as Seller|null);
    if(profile){
     setName(profile.name??"");setLocation(profile.location??"");setStoreDescription(profile.description??"");setWhatsapp(profile.whatsapp_url??"");setLogoUrl(profile.logo_url??"");setBannerUrl(profile.banner_url??"");
     const [{data:products,error:productError},{data:orders,error:orderError}]=await Promise.all([
      supabase.from("market_products").select("id,title,description,price_mwk,status,stock_quantity,category_id,condition,location,images:market_product_images(id,image_url,is_primary,sort_order)").eq("seller_id",profile.id).order("created_at",{ascending:false}),
      supabase.from("market_order_items").select("id,product_title,unit_price_mwk,quantity,fulfillment_status,order:market_orders(id,status,payment_status,delivery_name,delivery_phone,delivery_address,delivery_latitude,delivery_longitude,delivery_landmark,created_at)").eq("seller_id",profile.id).order("created_at",{ascending:false})
     ]);
     if(productError)throw productError;if(orderError)throw orderError;setMyProducts((products??[]) as Listing[]);setOrderItems(orders??[]);
    }else{setMyProducts([]);setOrderItems([]);}
   }
  }catch(e:any){Alert.alert("Seller Centre",e?.message||"Could not load seller information.");}
  finally{setLoading(false);}
 };
 useEffect(()=>{void load();},[]);
 const paidItems=orderItems.filter(x=>x.order?.payment_status==="paid");
 const revenue=paidItems.reduce((sum,x)=>sum+Number(x.unit_price_mwk)*Number(x.quantity),0);
 const pickImage=async(source:"camera"|"gallery"="gallery")=>{
  const available=5-existingImages.length-pickedImages.length;
  if(available<=0){Alert.alert("Photo limit reached","A product can have up to six photos. Remove an existing photo before adding more.");return;}
  if(source==="camera"){const permission=await ImagePicker.requestCameraPermissionsAsync();if(!permission.granted){Alert.alert("Camera permission needed","Allow camera access to take product photos.");return;}}
  const result=source==="camera"?await ImagePicker.launchCameraAsync({mediaTypes:["images"],quality:.8}):await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsMultipleSelection:true,selectionLimit:available,quality:.8});
  if(result.canceled)return;
  const assets=result.assets??[];
  for(const asset of assets){
   if(asset.fileSize&&asset.fileSize>5*1024*1024){Alert.alert("Image too large","Each product photo must be under 5 MB.");return;}
   if(!["image/jpeg","image/png","image/webp"].includes(asset.mimeType??"image/jpeg")){Alert.alert("Unsupported image","Choose JPEG, PNG or WebP photos.");return;}
  }
  setPickedImages(current=>[...current,...assets.map(asset=>({uri:asset.uri,mimeType:asset.mimeType??"image/jpeg",fileSize:asset.fileSize}))].slice(0,6-existingImages.length));
 };
 const clearForm=()=>{setEditingId(null);setTitle("");setPrice("");setQuantity("1");setImageUrl("");setPickedImages([]);setExistingImages([]);setProductDescription("");setCategory("");setCondition("new");setNegotiable(false);setProductLocation(location);setShowListingForm(false);};
 const saveDraft=async()=>{try{const raw=await AsyncStorage.getItem(DRAFTS_KEY);const drafts=raw?JSON.parse(raw):[];const draft={id:editingId??Date.now().toString(),title:title.trim()||"Untitled product",price,category:categories.find(x=>x.id===category)?.name??"Uncategorized",description:productDescription,createdAt:new Date().toISOString()};await AsyncStorage.setItem(DRAFTS_KEY,JSON.stringify([draft,...drafts.filter((x:any)=>x.id!==draft.id)]));Alert.alert("Draft saved","Your draft is saved on this device. Find it under Account → Saved Drafts.");}catch{Alert.alert("Could not save draft","Check device storage and try again.");}};
 const startEdit=(item:Listing)=>{
  setEditingId(item.id);setTitle(item.title);setPrice(String(item.price_mwk));setProductLocation(item.location??location);setQuantity(String(item.stock_quantity));setProductDescription(item.description??"");setCategory(item.category_id);setCondition(item.condition);setImageUrl("");setExistingImages([...(item.images??[])].sort((a,b)=>a.sort_order-b.sort_order));setPickedImages([]);setShowListingForm(true);
 };
 const apply=async()=>{
  if(actionLock.current)return;
  if(kycStatus!=="approved"){Alert.alert("Identity verification required","Complete identity verification and wait for approval before applying to sell.");return;}
  if(name.trim().length<2||location.trim().length<2){Alert.alert("Missing details","Enter your store name and location.");return;}
  actionLock.current=true;setBusy(true);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError)throw userError;
   if(!user){Alert.alert("Sign in required","Sign in before applying for a seller account.");return;}
   const slug=slugify(name)+"-"+user.id.slice(0,6);
   const {error}=await supabase.from("market_sellers").insert({auth_user_id:user.id,name:name.trim(),slug,location:location.trim(),description:storeDescription.trim(),status:"pending"});
   if(error)throw error;
   Alert.alert("Application submitted","Your seller profile is awaiting administrator approval.");await load();
  }catch(e:any){Alert.alert("Application failed",e?.message||"Please try again.");}
  finally{setBusy(false);actionLock.current=false;}
 };
 const saveListing=async()=>{
  if(actionLock.current)return;
  const amount=Number(price),stock=Number(quantity),cat=categories.find(x=>x.id===category);
  if(!seller||seller.status!=="active")return;
  if(kycStatus!=="approved"){Alert.alert("Identity verification required","Your KYC must be approved before publishing or editing products.");return;}
  if(title.trim().length<3||!Number.isSafeInteger(amount)||amount<=0||!Number.isInteger(stock)||stock<0||!cat){Alert.alert("Check listing","Enter a title, valid whole-number price, stock quantity and category.");return;}
  if(imageUrl.trim()&&!/^https:\/\//i.test(imageUrl.trim())){Alert.alert("Invalid image URL","Use HTTPS or choose a photo from your device.");return;}
  if(existingImages.length+pickedImages.length+(imageUrl.trim()?1:0)>5){Alert.alert("Photo limit reached","A product can have up to five photos.");return;}
  actionLock.current=true;setBusy(true);
  const uploadedPaths:string[]=[];
  try{
   const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sign in again to continue.");
   let productId=editingId;
   const values={category_id:cat.id,title:title.trim(),slug:slugify(title)+"-"+Date.now().toString(36),description:productDescription.trim(),price_mwk:amount,condition,stock_quantity:stock,location:(productLocation.trim()||location.trim()),...(editingId?{}:{seller_id:seller.id,status:"published",published_at:new Date().toISOString()})};
   if(editingId){const {error}=await supabase.from("market_products").update(values).eq("id",editingId).eq("seller_id",seller.id);if(error)throw error;}
   else{const {data,error}=await supabase.from("market_products").insert(values).select("id").single();if(error)throw error;productId=data.id;}
    if(!productId)throw new Error("Could not identify the product listing to attach photos.");
    const imageRows:{product_id:string;image_url:string;is_primary:boolean;sort_order:number}[]=[];
   for(const [index,pickedImage] of pickedImages.entries()){
    const response=await fetch(pickedImage.uri);if(!response.ok)throw new Error("Could not read one of the selected photos.");
    const bytes=await response.arrayBuffer();const ext=pickedImage.mimeType==="image/png"?"png":pickedImage.mimeType==="image/webp"?"webp":"jpg";
    const path=user.id+"/products/"+productId+"-"+Date.now()+"-"+index+"."+ext;
    const {error:uploadError}=await supabase.storage.from("market-media").upload(path,bytes,{contentType:pickedImage.mimeType,upsert:false,cacheControl:"31536000"});
    if(uploadError)throw uploadError;uploadedPaths.push(path);
    imageRows.push({product_id:productId,image_url:supabase.storage.from("market-media").getPublicUrl(path).data.publicUrl,is_primary:existingImages.length===0&&imageRows.length===0,sort_order:existingImages.length+imageRows.length});
   }
   if(imageUrl.trim())imageRows.push({product_id:productId,image_url:imageUrl.trim(),is_primary:existingImages.length===0&&imageRows.length===0,sort_order:existingImages.length+imageRows.length});
   if(imageRows.length){const {error:imageError}=await supabase.from("market_product_images").insert(imageRows);if(imageError)throw imageError;}

   Alert.alert(editingId?"Listing updated":"Product published",editingId?"Your changes have been saved.":"Your product is now published.");
   clearForm();await load();
  }catch(e:any){if(uploadedPaths.length)await supabase.storage.from("market-media").remove(uploadedPaths);Alert.alert("Could not save listing",e?.message||"Please try again.");}
  finally{setBusy(false);actionLock.current=false;}
 };
 const pickStoreImage=async(kind:"logo"|"banner")=>{
  const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,aspect:kind==="logo"?[1,1]:[16,5],quality:.8});
  if(result.canceled||!result.assets[0])return;
  const asset=result.assets[0];
  if(asset.fileSize&&asset.fileSize>5*1024*1024){Alert.alert("Image too large","Choose an image under 5 MB.");return;}
  if(!["image/jpeg","image/png","image/webp"].includes(asset.mimeType??"image/jpeg")){Alert.alert("Unsupported image","Choose JPEG, PNG or WebP.");return;}
  const picked={uri:asset.uri,mimeType:asset.mimeType??"image/jpeg",fileSize:asset.fileSize};
  if(kind==="logo"){setPickedLogo(picked);setLogoUrl("");}else{setPickedBanner(picked);setBannerUrl("");}
 };
 const updateSeller=async()=>{
  if(actionLock.current||!seller)return;if(name.trim().length<2||location.trim().length<2){Alert.alert("Check store details","Store name and location are required.");return;}
  actionLock.current=true;setBusy(true);const uploadedPaths:string[]=[];
  try{
   const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sign in again to continue.");
   const updates:any={name:name.trim(),slug:slugify(name)+"-"+seller.id.slice(0,6),description:storeDescription.trim(),location:location.trim(),whatsapp_url:whatsapp.trim()||null};
   for(const kind of ["logo","banner"] as const){
    const picked=kind==="logo"?pickedLogo:pickedBanner;
    if(!picked)continue;
    const ext=picked.mimeType==="image/png"?"png":picked.mimeType==="image/webp"?"webp":"jpg";
    const path=user.id+"/stores/"+seller.id+"/"+kind+"-"+Date.now()+"."+ext;
    const response=await fetch(picked.uri);if(!response.ok)throw new Error("Could not read the selected store image.");
    const bytes=await response.arrayBuffer();
    const {error:uploadError}=await supabase.storage.from("market-media").upload(path,bytes,{contentType:picked.mimeType,upsert:false,cacheControl:"31536000"});
    if(uploadError)throw uploadError;uploadedPaths.push(path);
    const url=supabase.storage.from("market-media").getPublicUrl(path).data.publicUrl;
    if(kind==="logo")updates.logo_url=url;else updates.banner_url=url;
   }
   const {error}=await supabase.from("market_sellers").update(updates).eq("id",seller.id);if(error)throw error;
   setPickedLogo(null);setPickedBanner(null);Alert.alert("Store updated","Your store profile and branding were saved.");await load();
  }catch(e:any){if(uploadedPaths.length)await supabase.storage.from("market-media").remove(uploadedPaths);Alert.alert("Update failed",e?.message||"Could not update store.");}
  finally{setBusy(false);actionLock.current=false;}
 };
 const setFulfilment=async(item:any,status:"shipped"|"delivered")=>{
  if(actionLock.current)return;
  actionLock.current=true;setBusy(true);
  try{const {error}=await supabase.rpc("update_market_order_item_status",{p_item_id:item.id,p_status:status,p_seller_note:null});if(error)throw error;await load();}
  catch(e:any){Alert.alert("Update failed",e?.message||"Could not update fulfilment.");}
  finally{actionLock.current=false;setBusy(false);}
 };
 if(loading)return <View style={s.center}><ActivityIndicator color="#ef7b25"/><Text style={s.meta}>Loading seller account…</Text></View>;
 if(!seller)return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.wrap}><Text style={s.title}>Become a seller</Text><Text style={s.meta}>One account for shopping and selling. Verify your identity first; seller access is a separate approval step.</Text><SellerKycVerification onStatusChange={setKycStatus}/>{kycStatus==="approved"?<><Text style={s.section}>Create your store</Text><Text style={s.label}>Store name</Text><TextInput value={name} onChangeText={setName} style={s.input} placeholder="Your business or shop name"/><Text style={s.label}>City / District</Text><TextInput value={location} onChangeText={setLocation} style={s.input} placeholder="e.g. Lilongwe"/><Text style={s.label}>About your store</Text><TextInput value={storeDescription} onChangeText={setStoreDescription} style={[s.input,{height:90,textAlignVertical:"top"}]} multiline/><Pressable disabled={busy} style={s.button} onPress={()=>void apply()}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Submit seller application</Text>}</Pressable></>:<View style={s.notice}><Text style={s.noticeText}>The seller application form unlocks after identity verification is approved.</Text></View>}</ScrollView>;
 if(seller.status==="pending")return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.wrap}><Text style={s.title}>Application pending</Text><Text style={s.meta}>Store: {seller.name}</Text><SellerKycVerification onStatusChange={setKycStatus}/><View style={s.notice}><Text style={s.noticeText}>Your seller application awaits administrator approval. Identity approval and seller approval are separate checks.</Text></View></ScrollView>;
 if(seller.status!=="active")return <View style={s.wrap}><Text style={s.title}>Seller account unavailable</Text><Text style={s.meta}>Contact Malawi Market support.</Text></View>;
 return <View style={{flex:1}}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.wrap}>
  {!showListingForm?<>
  <Text style={s.title}>Seller Centre</Text><Text style={s.meta}>{seller.name} · Approved seller</Text><SellerKycVerification onStatusChange={setKycStatus}/>{kycStatus!=="approved"?<View style={s.notice}><Text style={s.noticeText}>Product publishing and listing edits are locked until your identity verification is approved.</Text></View>:null}
  <View style={s.storeHero}><View style={s.storeHeroTop}><View style={s.storeAvatar}>{seller.logo_url?<Image source={{uri:seller.logo_url}} style={{width:54,height:54,borderRadius:17}}/>:<Text style={{fontSize:25,color:"#C2410C"}}>▣</Text>}</View><View style={{flex:1}}><Text style={s.storeHeroName}>{seller.name}</Text><Text style={s.storeHeroLocation}>⌖ {seller.location||"Set your store location"}</Text></View><View style={s.verifiedPill}><Text style={s.verifiedPillText}>✓ VERIFIED SELLER</Text></View></View><View style={s.storeHeroStats}><View style={s.storeHeroStat}><Text style={s.storeHeroValue}>{myProducts.filter(x=>x.status==="published").length}</Text><Text style={s.storeHeroLabel}>Active listings</Text></View><View style={s.storeHeroDivider}/><View style={s.storeHeroStat}><Text style={s.storeHeroValue}>{paidItems.length}</Text><Text style={s.storeHeroLabel}>Paid orders</Text></View><View style={s.storeHeroDivider}/><View style={s.storeHeroStat}><Text style={[s.storeHeroValue,{fontSize:13}]}>{money(revenue)}</Text><Text style={s.storeHeroLabel}>Gross sales</Text></View></View></View>
  <AppButton label="+  List a New Product" fullWidth style={{marginTop:16}} disabled={kycStatus!=="approved"} onPress={()=>{clearForm();setShowListingForm(true);}}/>
  <View style={s.quickActions}><Pressable style={s.quickAction} onPress={()=>onOpenDrafts?.()}><Text style={s.quickActionIcon}>▤</Text><Text style={s.quickActionText}>Saved drafts</Text></Pressable><Pressable style={s.quickAction} onPress={()=>onOpenAdvertiser?.()}><Text style={s.quickActionIcon}>↗</Text><Text style={s.quickActionText}>Promote / Advertise</Text></Pressable></View>
  </>:null}
  {!showListingForm?<>
  <Text style={s.section}>Store profile</Text>
  <Text style={s.label}>Store banner</Text>{pickedBanner?<Image source={{uri:pickedBanner.uri}} style={s.storeBannerPreview}/>:bannerUrl?<Image source={{uri:bannerUrl}} style={s.storeBannerPreview}/>:null}<Pressable disabled={busy} style={s.secondary} onPress={()=>void pickStoreImage("banner")}><Text style={s.secondaryText}>Choose store banner</Text></Pressable>
  <Text style={s.label}>Store logo</Text>{pickedLogo?<Image source={{uri:pickedLogo.uri}} style={s.storeLogoPreview}/>:logoUrl?<Image source={{uri:logoUrl}} style={s.storeLogoPreview}/>:null}<Pressable disabled={busy} style={s.secondary} onPress={()=>void pickStoreImage("logo")}><Text style={s.secondaryText}>Choose store logo</Text></Pressable>
  <Text style={s.label}>Store name</Text><TextInput value={name} onChangeText={setName} style={s.input}/><Text style={s.label}>Location</Text><TextInput value={location} onChangeText={setLocation} style={s.input}/><Text style={s.label}>Description</Text><TextInput value={storeDescription} onChangeText={setStoreDescription} style={[s.input,{height:70,textAlignVertical:"top"}]} multiline/><Text style={s.label}>WhatsApp contact URL (optional)</Text><TextInput value={whatsapp} onChangeText={setWhatsapp} style={s.input} autoCapitalize="none" placeholder="https://wa.me/265..."/><Pressable disabled={busy} style={s.secondary} onPress={()=>void updateSeller()}><Text style={s.secondaryText}>Save store profile</Text></Pressable>
  </>:null}
  {showListingForm?<>
  <Pressable onPress={()=>setShowListingForm(false)} style={{paddingVertical:10}}><Text style={{fontSize:14,fontWeight:"800",color:"#C2410C"}}>‹ Back to Seller Centre</Text></Pressable>
  <Text style={s.section}>{editingId?"Edit listing":"Create / List a Product"}</Text>
  <Text style={s.label}>Product title</Text><TextInput value={title} onChangeText={setTitle} style={s.input} placeholder="e.g. Samsung Galaxy A54 5G - 128GB"/>
  <Text style={s.label}>Price in Malawi Kwacha</Text><View style={s.priceField}><Text style={s.pricePrefix}>MK</Text><TextInput value={price?Number(price).toLocaleString("en-US"):""} onChangeText={v=>setPrice(v.replace(/[^0-9]/g,""))} keyboardType="numeric" style={s.priceInput} placeholder="150,000"/></View><Pressable style={s.toggleRow} onPress={()=>setNegotiable(v=>!v)}><Text style={s.label}>Price negotiable</Text><View style={[s.toggleTrack,negotiable&&s.toggleTrackOn]}><View style={[s.toggleThumb,negotiable&&s.toggleThumbOn]}/></View></Pressable>
  <Text style={s.label}>Category</Text><Pressable style={s.categorySelect} onPress={()=>setCategoryPicker(true)}><Text style={{color:category?"#111827":"#9CA3AF",fontSize:14}}>{categories.find(x=>x.id===category)?.name??"Choose a category"}</Text><Text style={{color:"#F97316",fontSize:20}}>⌄</Text></Pressable>
  <Text style={s.label}>Condition</Text><View style={s.pills}>{[{v:"new",label:"New"},{v:"used",label:"Used - Good"},{v:"refurbished",label:"Refurbished"}].map(x=><Pressable key={x.v} onPress={()=>setCondition(x.v)} style={[s.pill,condition===x.v&&s.pillActive]}><Text style={[s.pillText,condition===x.v&&{color:"#fff"}]}>{x.label}</Text></Pressable>)}</View>
  <Text style={s.label}>Stock quantity</Text><TextInput value={quantity} onChangeText={setQuantity} keyboardType="numeric" style={s.input}/>
  <Text style={s.label}>City / District</Text><View style={s.cityPills}>{cities.map(city=><Pressable key={city} onPress={()=>setProductLocation(city)} style={[s.pill,productLocation.toLowerCase()===city.toLowerCase()&&s.pillActive]}><Text style={[s.pillText,productLocation.toLowerCase()===city.toLowerCase()&&{color:"#FFFFFF"}]}>{city}</Text></Pressable>)}</View><TextInput value={productLocation} onChangeText={setProductLocation} style={s.input} placeholder="Or enter another district"/>
  <Text style={s.label}>Product photos · up to 5</Text>
  {(existingImages.length>0||pickedImages.length>0)?<ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9,paddingVertical:8}}>
   {existingImages.map(image=><View key={image.id} style={{position:"relative"}}><Image source={{uri:image.image_url}} style={s.galleryPreview}/><Text style={s.photoTag}>{image.is_primary?"COVER":"EXISTING"}</Text></View>)}
   {pickedImages.map((image,index)=><View key={image.uri+index} style={{position:"relative"}}><Image source={{uri:image.uri}} style={s.galleryPreview}/><Text style={s.photoTag}>{existingImages.length===0&&index===0?"COVER":"NEW PHOTO"}</Text><Pressable onPress={()=>setPickedImages(v=>v.filter((_,i)=>i!==index))} style={s.photoRemove}><Text style={s.photoRemoveText}>×</Text></Pressable><View style={s.photoOrder}><Pressable disabled={index===0} onPress={()=>setPickedImages(v=>{const n=[...v];[n[index-1],n[index]]=[n[index],n[index-1]];return n;})}><Text style={s.action}>←</Text></Pressable><Pressable disabled={index===pickedImages.length-1} onPress={()=>setPickedImages(v=>{const n=[...v];[n[index+1],n[index]]=[n[index],n[index+1]];return n;})}><Text style={s.action}>→</Text></Pressable></View></View>)}
  </ScrollView>:null}
  <Pressable disabled={busy} style={s.uploadBox} onPress={()=>Alert.alert("Add product photos","Choose a photo source.",[{text:"Cancel",style:"cancel"},{text:"Take photo",onPress:()=>void pickImage("camera")},{text:"Choose from gallery",onPress:()=>void pickImage("gallery")}])}><Text style={s.uploadPlus}>＋</Text><Text style={s.uploadBoxTitle}>Add up to 5 photos</Text><Text style={s.meta}>{existingImages.length+pickedImages.length}/5 selected · Camera or gallery</Text></Pressable>
  <TextInput value={imageUrl} onChangeText={setImageUrl} autoCapitalize="none" style={s.input} placeholder="Or add one HTTPS image URL"/>
  <Text style={s.label}>Delivery options</Text><Pressable style={s.deliveryRow} onPress={()=>setPickupAvailable(v=>!v)}><Text style={s.deliveryLabel}>Pickup available</Text><Text style={s.deliveryCheck}>{pickupAvailable?"✓":"○"}</Text></Pressable><Pressable style={s.deliveryRow} onPress={()=>setLocalDelivery(v=>!v)}><Text style={s.deliveryLabel}>Local delivery</Text><Text style={s.deliveryCheck}>{localDelivery?"✓":"○"}</Text></Pressable><Text style={s.meta}>Delivery options are visual preferences only; this listing database does not currently save them.</Text><Text style={s.label}>Description</Text><TextInput value={productDescription} onChangeText={setProductDescription} maxLength={1500} multiline style={[s.input,{height:120,textAlignVertical:"top"}]} placeholder="Describe condition, features and what is included"/><Text style={s.meta}>{productDescription.length}/1500 characters</Text>
  <Text style={s.small}>Photos are stored in the Malawi Market media bucket. Maximum image size: 5 MB.</Text>
  {editingId?<Pressable style={s.secondary} onPress={clearForm}><Text style={s.secondaryText}>Cancel editing</Text></Pressable>:null}
  </>:null}
  {!showListingForm?<>
  <Text style={s.section}>Your listings ({myProducts.length})</Text>
  {!myProducts.length?<View style={s.notice}><Text style={s.noticeText}>You have no listings yet. Add a product above to start selling on Malawi Market.</Text></View>:null}
  {myProducts.map(item=><View key={item.id} style={s.listing}><View style={s.listingImageWrap}>{item.images?.find(x=>x.is_primary)?.image_url||item.images?.[0]?.image_url?<Image source={{uri:item.images.find(x=>x.is_primary)?.image_url??item.images?.[0]?.image_url}} style={s.listingImage}/>:<Text style={{color:"#9CA3AF",fontSize:22}}>▧</Text>}</View><View style={{flex:1}}><Text numberOfLines={2} style={s.listingTitle}>{item.title}</Text><Text style={s.listingPrice}>{money(item.price_mwk)}</Text><View style={s.listingStatus}><Text style={[s.statusBadgeText,item.status==="published"?s.statusLiveText:item.status==="sold"?s.statusSoldText:s.statusOtherText]}>{item.status==="published"?"LIVE":item.status==="sold"?"SOLD":item.status.toUpperCase()}</Text><Text style={s.meta}>Stock {item.stock_quantity}</Text></View><View style={s.actions}><Pressable disabled={busy||kycStatus!=="approved"} onPress={()=>startEdit(item)}><Text style={s.action}>Edit</Text></Pressable><Pressable disabled={busy||kycStatus!=="approved"} onPress={async()=>{if(actionLock.current)return;actionLock.current=true;setBusy(true);try{const next=item.status==="published"?"archived":"published";const {error}=await supabase.from("market_products").update({status:next,published_at:next==="published"?new Date().toISOString():null}).eq("id",item.id);if(error)throw error;await load();}catch(e:any){Alert.alert("Update failed",e?.message||"Could not update listing.");}finally{actionLock.current=false;setBusy(false);}}}><Text style={s.action}>{item.status==="published"?"Archive":"Republish"}</Text></Pressable></View></View></View>)}
  <Text style={s.section}>Customer orders ({paidItems.length})</Text>
  {paidItems.map(item=><View key={item.id} style={s.listing}><View style={{flex:1}}><Text style={s.listingTitle}>{item.product_title} × {item.quantity}</Text><Text style={s.meta}>Order {String(item.order.id).slice(0,8)} · {money(Number(item.unit_price_mwk)*Number(item.quantity))} · {String(item.fulfillment_status).replace(/_/g," ")}</Text><Text style={s.meta}>Deliver to: {item.order.delivery_name} · {item.order.delivery_phone}</Text><Text style={s.meta}>{item.order.delivery_address}</Text>{item.order.delivery_landmark?<Text style={s.meta}>Landmark: {item.order.delivery_landmark}</Text>:null}{item.order.delivery_latitude!==null&&item.order.delivery_longitude!==null?<Text style={s.meta}>GPS pin: {Number(item.order.delivery_latitude).toFixed(5)}, {Number(item.order.delivery_longitude).toFixed(5)}</Text>:null}<Pressable onPress={()=>{const url=item.order.delivery_latitude!==null&&item.order.delivery_longitude!==null?"https://www.google.com/maps/dir/?api=1&destination="+item.order.delivery_latitude+","+item.order.delivery_longitude:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(item.order.delivery_address);void Linking.openURL(url);}}><Text style={s.action}>Open delivery location ↗</Text></Pressable></View><View style={s.actions}>{item.fulfillment_status==="processing"?<Pressable disabled={busy} onPress={()=>void setFulfilment(item,"shipped")}><Text style={s.action}>Mark shipped</Text></Pressable>:null}{item.fulfillment_status==="shipped"||item.fulfillment_status==="ready_for_pickup"?<Pressable disabled={busy} onPress={()=>void setFulfilment(item,"delivered")}><Text style={s.action}>Mark delivered</Text></Pressable>:null}</View></View>)}
  {!paidItems.length?<Text style={s.meta}>Paid orders will appear here. Do not fulfil orders awaiting payment.</Text>:null}
  </>:null}
  <Modal visible={categoryPicker} transparent animationType="slide" onRequestClose={()=>setCategoryPicker(false)}><Pressable style={s.modalBackdrop} onPress={()=>setCategoryPicker(false)}><Pressable style={s.categorySheet} onPress={()=>{}}><View style={s.sheetHandle}/><Text style={s.sheetTitle}>Choose a category</Text><ScrollView style={{maxHeight:340}}>{categories.map(item=><Pressable key={item.id} style={s.categoryOption} onPress={()=>{setCategory(item.id);setCategoryPicker(false);}}><Text style={s.categoryOptionText}>{item.name}</Text>{category===item.id?<Text style={s.categoryCheck}>✓</Text>:null}</Pressable>)}</ScrollView><AppButton label="Close" variant="secondary" fullWidth onPress={()=>setCategoryPicker(false)}/></Pressable></Pressable></Modal>
 </ScrollView>{showListingForm?<View style={s.stickyFormBar}><AppButton label="Save Draft" variant="secondary" style={{flex:1}} onPress={()=>void saveDraft()}/><AppButton label={editingId?"Save Changes":"Publish Listing"} style={{flex:1}} loading={busy} disabled={kycStatus!=="approved"} onPress={()=>void saveListing()}/></View>:null}</View>;
}
const s=StyleSheet.create({cityPills:{flexDirection:"row",flexWrap:"wrap",gap:7,marginBottom:8},photoRemove:{position:"absolute",right:4,top:4,width:25,height:25,borderRadius:13,backgroundColor:"#DC2626",alignItems:"center",justifyContent:"center"},photoRemoveText:{fontSize:19,fontWeight:"900",color:"#FFFFFF",lineHeight:21},photoOrder:{position:"absolute",left:4,right:4,bottom:3,flexDirection:"row",justifyContent:"space-between",backgroundColor:"rgba(255,255,255,0.9)",borderRadius:9,paddingHorizontal:8},deliveryRow:{minHeight:44,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#F3F4F6"},deliveryLabel:{fontSize:13,fontWeight:"600",color:"#374151"},deliveryCheck:{fontSize:20,fontWeight:"900",color:"#F97316"},modalBackdrop:{flex:1,backgroundColor:"rgba(17,24,39,0.45)",justifyContent:"flex-end"},categorySheet:{backgroundColor:"#FFFFFF",borderTopLeftRadius:22,borderTopRightRadius:22,padding:20,paddingBottom:28},sheetHandle:{width:42,height:4,borderRadius:3,backgroundColor:"#D1D5DB",alignSelf:"center",marginBottom:18},sheetTitle:{fontSize:18,fontWeight:"800",color:"#111827",marginBottom:12},categoryOption:{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#F3F4F6"},categoryOptionText:{fontSize:14,fontWeight:"600",color:"#374151"},categoryCheck:{fontSize:18,color:"#F97316",fontWeight:"900"},quickActions:{flexDirection:"row",gap:10,marginTop:10},quickAction:{flex:1,minHeight:46,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,backgroundColor:"#FFF7ED",borderWidth:1,borderColor:"#FDBA74",borderRadius:13},quickActionIcon:{fontSize:17,color:"#C2410C",fontWeight:"800"},quickActionText:{fontSize:12,color:"#9A3412",fontWeight:"800"},storeHero:{backgroundColor:"#FFFFFF",borderRadius:18,borderWidth:1,borderColor:"#E5E7EB",padding:15,marginTop:14,...marketElevation.card},storeHeroTop:{flexDirection:"row",alignItems:"center",gap:12},storeAvatar:{width:54,height:54,borderRadius:17,backgroundColor:"#FFF7ED",alignItems:"center",justifyContent:"center",overflow:"hidden"},storeHeroName:{fontSize:17,fontWeight:"800",color:"#111827"},storeHeroLocation:{fontSize:12,color:"#6B7280",marginTop:3},verifiedPill:{backgroundColor:"#ECFDF5",borderRadius:20,paddingHorizontal:9,paddingVertical:6},verifiedPillText:{fontSize:9,fontWeight:"900",color:"#047857"},storeHeroStats:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:17,paddingTop:13,borderTopWidth:1,borderTopColor:"#F3F4F6"},storeHeroStat:{flex:1,alignItems:"center"},storeHeroValue:{fontSize:17,fontWeight:"900",color:"#111827"},storeHeroLabel:{fontSize:10,color:"#6B7280",marginTop:4},storeHeroDivider:{width:1,height:30,backgroundColor:"#E5E7EB"},priceField:{flexDirection:"row",alignItems:"center",backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E7EB",borderRadius:13,paddingHorizontal:14},pricePrefix:{fontSize:16,fontWeight:"900",color:"#C2410C",marginRight:10},priceInput:{flex:1,minHeight:52,fontSize:20,fontWeight:"800",color:"#111827"},toggleRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:10},toggleTrack:{width:44,height:25,borderRadius:14,backgroundColor:"#D1D5DB",padding:3,justifyContent:"center"},toggleTrackOn:{backgroundColor:"#F97316",alignItems:"flex-end"},toggleThumb:{width:19,height:19,borderRadius:10,backgroundColor:"#FFFFFF"},toggleThumbOn:{},categorySelect:{minHeight:50,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E7EB",borderRadius:12,paddingHorizontal:14,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},uploadBox:{minHeight:118,borderWidth:1.5,borderStyle:"dashed",borderColor:"#FDBA74",borderRadius:15,backgroundColor:"#FFFAF5",alignItems:"center",justifyContent:"center",marginTop:10},uploadPlus:{fontSize:25,color:"#C2410C",fontWeight:"700"},uploadBoxTitle:{fontSize:14,fontWeight:"800",color:"#9A3412",marginTop:4},stickyFormBar:{position:"absolute",left:0,right:0,bottom:0,flexDirection:"row",gap:10,paddingHorizontal:16,paddingTop:12,paddingBottom:Math.max(14,StatusBar.currentHeight?8:14),backgroundColor:"rgba(255,255,255,0.97)",borderTopWidth:1,borderTopColor:"#E5E7EB",...marketElevation.card},wrap:{padding:16,paddingTop:Math.max(16,StatusBar.currentHeight??0),paddingBottom:150,backgroundColor:"#F6F7F9"},center:{padding:30,alignItems:"center"},title:{...marketType.screenTitle,color:"#111827",marginTop:10,marginBottom:9},section:{...marketType.sectionTitle,color:"#111827",marginTop:24,marginBottom:7},meta:{fontSize:12,color:"#4b5563",lineHeight:17},label:{fontSize:12,fontWeight:"800",color:"#414b59",marginTop:15,marginBottom:6},input:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E7EB",borderRadius:13,padding:14,fontSize:14,color:"#111827"},button:{backgroundColor:"#F97316",paddingHorizontal:18,paddingVertical:14,borderRadius:14,alignItems:"center",marginTop:18,minHeight:50,justifyContent:"center"},buttonText:{color:"#fff",fontWeight:"800",fontSize:14},secondary:{backgroundColor:"#111827",borderWidth:1,borderColor:"#111827",padding:12,borderRadius:9,alignItems:"center",marginTop:9},secondaryText:{color:"#ffffff",fontSize:12,fontWeight:"800"},notice:{backgroundColor:"#fff1e5",padding:12,borderRadius:9,marginTop:14},noticeText:{fontSize:12,color:"#854d22",fontWeight:"700",lineHeight:16},listing:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E7EB",borderRadius:14,padding:12,marginTop:8,flexDirection:"row",alignItems:"center",gap:11},listingImageWrap:{width:76,height:76,borderRadius:12,backgroundColor:"#F3F4F6",alignItems:"center",justifyContent:"center",overflow:"hidden"},listingImage:{width:76,height:76,resizeMode:"cover"},listingPrice:{fontSize:14,fontWeight:"900",color:"#C2410C",marginTop:4},listingStatus:{flexDirection:"row",alignItems:"center",gap:9,marginTop:5},statusBadgeText:{fontSize:9,fontWeight:"900",paddingHorizontal:8,paddingVertical:4,borderRadius:12,overflow:"hidden"},statusLiveText:{backgroundColor:"#ECFDF5",color:"#047857"},statusSoldText:{backgroundColor:"#F3F4F6",color:"#6B7280"},statusOtherText:{backgroundColor:"#FFFBEB",color:"#92400E"},listingTitle:{fontSize:12,fontWeight:"800",color:"#111827"},action:{fontSize:12,fontWeight:"900",color:"#F97316",paddingVertical:5},actions:{gap:6,alignItems:"flex-end"},pills:{flexDirection:"row",flexWrap:"wrap",gap:7},pill:{backgroundColor:"#fff",borderWidth:1,borderColor:"#E5E7EB",borderRadius:18,paddingVertical:8,paddingHorizontal:11},pillActive:{backgroundColor:"#F97316",borderColor:"#F97316"},pillText:{fontSize:12,color:"#414b59",fontWeight:"700"},stats:{flexDirection:"row",gap:8,marginTop:16},stat:{flex:1,backgroundColor:"#fff",padding:10,borderRadius:10,borderWidth:1,borderColor:"#E5E7EB"},statValue:{fontSize:14,fontWeight:"900",color:"#111827"},statLabel:{fontSize:12,color:"#4b5563",marginTop:4},storeBannerPreview:{width:"100%",height:116,borderRadius:10,marginTop:8,backgroundColor:"#eef1f4"},storeLogoPreview:{width:90,height:90,borderRadius:45,marginTop:8,backgroundColor:"#eef1f4"},preview:{width:"100%",height:160,borderRadius:10,marginTop:8,backgroundColor:"#eef1f4"},galleryPreview:{width:118,height:112,borderRadius:10,backgroundColor:"#eef1f4"},photoTag:{position:"absolute",left:5,bottom:5,backgroundColor:"#172b46",color:"#fff",fontSize:9,fontWeight:"900",paddingHorizontal:5,paddingVertical:3,borderRadius:4},small:{fontSize:12,color:"#4b5563",marginTop:8,lineHeight:15}});
