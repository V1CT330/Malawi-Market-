import React,{useEffect,useState} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {ScrollView,View,Text,TextInput,Pressable,StyleSheet,Switch,Alert,Image,ActivityIndicator,BackHandler} from "react-native";
import * as ImagePicker from "expo-image-picker";
import {supabase} from "../lib/supabase";
import {AuthScreen} from "./AuthScreen";
import {SellerPortal} from "./SellerPortal";
import {AdminDashboard} from "./AdminDashboard";
import {AdvertiserPortal} from "./AdvertiserPortal";
import {marketText,MarketLanguage} from "../lib/i18n";
import {MarketIcon} from "../components/MarketIcon";
import {AppButton} from "../components/AppButton";

const KEY_DRAFTS="@malawi-market/seller-drafts";
const KEY_PROFILE="@malawi-market/profile";
type Draft={id:string;title:string;price:string;category:string;description:string;createdAt:string};
type Profile={displayName:string;phone:string;location:string;language:string;notifications:boolean;dataSaver:boolean;avatarUrl:string;theme:"light"|"dark";accentColor:string};
type Notice={id:string;title:string;body:string;kind:string;read_at:string|null;created_at:string};
const initialProfile:Profile={displayName:"",phone:"",location:"",language:"English",notifications:true,dataSaver:false,avatarUrl:"",theme:"light",accentColor:"#F97316"};
const accentPresets=[{name:"Malawi Orange",hex:"#F97316"},{name:"Blue",hex:"#3B82F6"},{name:"Green",hex:"#16A34A"},{name:"Purple",hex:"#8B5CF6"},{name:"Red",hex:"#EF4444"},{name:"Teal",hex:"#0D9488"},{name:"Pink",hex:"#DB2777"},{name:"Gold",hex:"#D97706"},{name:"Black",hex:"#202124"}];
const money=(n:number)=>"MK "+Number(n||0).toLocaleString("en-US");
const tr=(language:string,english:string)=>marketText(language,english);

export function AccountScreens({language,initialScreen="menu",onLanguageChange,passwordRecovery,onPasswordRecoveryComplete,onHardwareBack,onAppearanceChange,onDataSaverChange}:{language:MarketLanguage;initialScreen?:"menu"|"seller";onLanguageChange:(language:MarketLanguage)=>void;passwordRecovery:boolean;onPasswordRecoveryComplete:()=>void;onHardwareBack:()=>void;onAppearanceChange:(theme:"light"|"dark",accentColor:string)=>void;onDataSaverChange:(enabled:boolean)=>void}){
 const [screen,setScreen]=useState<"menu"|"seller"|"orders"|"profile"|"settings"|"auth"|"drafts"|"notifications"|"admin"|"advertiser">(initialScreen);
 useEffect(()=>{setScreen(initialScreen);},[initialScreen]);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [profile,setProfile]=useState<Profile>(initialProfile);
 const [hexInput,setHexInput]=useState(initialProfile.accentColor);
 useEffect(()=>setHexInput(profile.accentColor),[profile.accentColor]);
 const [orders,setOrders]=useState<any[]>([]);
 const [notifications,setNotifications]=useState<Notice[]>([]);
 const [accountEmail,setAccountEmail]=useState("");
 const [isAdmin,setIsAdmin]=useState(false);
 const [loadingProfile,setLoadingProfile]=useState(false);
 useEffect(()=>{setProfile(v=>({...v,language}));},[language]);
 useEffect(()=>{if(passwordRecovery)setScreen("auth");},[passwordRecovery]);
 useEffect(()=>{
  const subscription=BackHandler.addEventListener("hardwareBackPress",()=>{
   if(screen!=="menu"){setScreen("menu");return true;}
   onHardwareBack();
   return true;
  });
  return()=>subscription.remove();
 },[screen,onHardwareBack]);
 const [saving,setSaving]=useState(false);
 const unread=notifications.filter(x=>!x.read_at).length;
 const isDark=profile.theme==="dark";
 const accountSurface=isDark?"#1b1f27":"#ffffff";
 const accountInk=isDark?"#f3f4f6":"#29292e";
 const accountMuted=isDark?"#aab2bf":"#4b5563";
 const accountLine=isDark?"#343b47":"#d9dde3";
 useEffect(()=>{
  void supabase.auth.getSession().then(({data})=>setAccountEmail(data.session?.user.email??""));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{setAccountEmail(session?.user.email??"");if(event==="PASSWORD_RECOVERY")setScreen("auth");});
  return()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{void AsyncStorage.getItem(KEY_DRAFTS).then(v=>{if(v)setDrafts(JSON.parse(v));}).catch(()=>{});},[]);
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   if(!accountEmail){setIsAdmin(false);setOrders([]);setNotifications([]);const raw=await AsyncStorage.getItem(KEY_PROFILE);if(active&&raw)try{setProfile({...initialProfile,...JSON.parse(raw)});}catch{}return;}
   setLoadingProfile(true);
   const {data:{user}}=await supabase.auth.getUser();if(!user){setLoadingProfile(false);return;}
   const [p,o,n,a]=await Promise.all([
    supabase.from("profiles").select("display_name,phone,location,avatar_url").eq("id",user.id).maybeSingle(),
    supabase.from("market_orders").select("id,status,payment_status,total_mwk,created_at,payment_reference,market_order_items(product_title,quantity,unit_price_mwk,fulfillment_status),market_payment_attempts(timed_account_number,expires_at,status,provider_reference)").eq("buyer_user_id",user.id).order("created_at",{ascending:false}),
    supabase.from("market_notifications").select("id,title,body,kind,read_at,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
    supabase.rpc("has_role",{_user_id:user.id,_role:"admin"})
   ]);
   if(!active)return;
   const profileData=p.data;if(profileData)setProfile(v=>({...v,displayName:profileData.display_name??"",phone:profileData.phone??"",location:profileData.location??"",avatarUrl:profileData.avatar_url??""}));
   if(o.data)setOrders(o.data);if(n.data)setNotifications(n.data);setIsAdmin(a.data===true);setLoadingProfile(false);
  };
  void load();
  return()=>{active=false;};
 },[accountEmail]);
 useEffect(()=>{
  if(!accountEmail)return;
  let channel:any;
  void supabase.auth.getUser().then(({data:{user}})=>{
   if(!user)return;
   channel=supabase.channel("market-notifications-"+user.id).on("postgres_changes",{event:"*",schema:"public",table:"market_notifications",filter:"user_id=eq."+user.id},payload=>{
    if(payload.eventType==="INSERT")setNotifications(v=>[payload.new as Notice,...v].slice(0,100));
    else if(payload.eventType==="UPDATE")setNotifications(v=>v.map(x=>x.id===payload.new.id?payload.new as Notice:x));
   }).subscribe();
  });
  return()=>{if(channel)void supabase.removeChannel(channel);};
 },[accountEmail]);
 const persistDrafts=async(next:Draft[])=>{setDrafts(next);await AsyncStorage.setItem(KEY_DRAFTS,JSON.stringify(next));};
 const saveProfile=async()=>{
  setSaving(true);
  try{
   const {data:{user}}=await supabase.auth.getUser();
   if(user){const {error}=await supabase.from("profiles").upsert({id:user.id,display_name:profile.displayName.trim()||null,phone:profile.phone.trim()||null,location:profile.location.trim()||null,avatar_url:profile.avatarUrl||null,updated_at:new Date().toISOString()},{onConflict:"id"});if(error)throw error;}
   await AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(profile));Alert.alert("Profile saved","Your profile details have been saved.");
  }catch(e:any){Alert.alert("Could not save profile",e?.message||"Try again.");}
  finally{setSaving(false);}
 };
 const uploadAvatar=async()=>{
  const {data:{user}}=await supabase.auth.getUser();if(!user){Alert.alert("Sign in required","Sign in before uploading a profile photo.");return;}
  const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,aspect:[1,1],quality:.8});
  if(result.canceled||!result.assets[0])return;const asset=result.assets[0];
  if(asset.fileSize&&asset.fileSize>5*1024*1024){Alert.alert("Image too large","Choose an image under 5 MB.");return;}
  setSaving(true);
  try{const response=await fetch(asset.uri);if(!response.ok)throw new Error("Could not read selected image.");const bytes=await response.arrayBuffer();const mime=asset.mimeType==="image/png"?"image/png":asset.mimeType==="image/webp"?"image/webp":"image/jpeg";const ext=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg";const path=user.id+"/profile/avatar-"+Date.now()+"."+ext;const {error}=await supabase.storage.from("market-media").upload(path,bytes,{contentType:mime,upsert:false});if(error)throw error;const url=supabase.storage.from("market-media").getPublicUrl(path).data.publicUrl;setProfile(v=>({...v,avatarUrl:url}));}
  catch(e:any){Alert.alert("Upload failed",e?.message||"Could not upload profile photo.");}
  finally{setSaving(false);}
 };
 const markRead=async(id:string)=>{const now=new Date().toISOString();const {error}=await supabase.from("market_notifications").update({read_at:now}).eq("id",id);if(error)Alert.alert("Could not update notification",error.message);else setNotifications(v=>v.map(x=>x.id===id?{...x,read_at:now}:x));};
 const markAllRead=async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user)return;const now=new Date().toISOString();const {error}=await supabase.from("market_notifications").update({read_at:now}).eq("user_id",user.id).is("read_at",null);if(error)Alert.alert("Could not update notifications",error.message);else setNotifications(v=>v.map(x=>({...x,read_at:x.read_at??now})));};
 const back=()=>setScreen("menu");
 const header=(name:string)=><><Pressable onPress={back} style={s.back}><Text style={s.backText}>‹  Account</Text></Pressable><Text style={[s.title,{color:profile.theme==="dark"?"#f3f4f6":"#202124"}]}>{tr(profile.language,name)}</Text></>;
 const row=(icon:string,name:string,desc:string,action:()=>void)=><Pressable onPress={action} style={[s.menuRow,{backgroundColor:"transparent",borderColor:"transparent"}]}><View style={[s.icon,{backgroundColor:isDark?"#39271d":"#fff1e5"}]}><MarketIcon name={icon} size={21} color="#e87520"/></View><View style={{flex:1}}><Text style={[s.menuTitle,{color:accountInk}]}>{tr(profile.language,name)}</Text><Text style={[s.meta,{color:accountMuted}]}>{desc}</Text></View><Text style={s.arrow}>›</Text></Pressable>;
 const group=(title:string,children:React.ReactNode)=><View style={[s.menuGroup,{backgroundColor:accountSurface,borderColor:accountLine}]}><Text style={[s.groupTitle,{color:accountMuted}]}>{title}</Text>{children}</View>;
 const divider=<View style={[s.groupDivider,{backgroundColor:accountLine}]}/>;
 return <ScrollView showsVerticalScrollIndicator={false} style={[s.root,{backgroundColor:profile.theme==="dark"?"#111318":"#ffffff"}]} contentContainerStyle={s.content}>
 {screen==="menu"&&<><Text style={[s.title,{color:profile.theme==="dark"?"#f3f4f6":"#202124"}]}>{tr(profile.language,"Your account")}</Text><Text style={[s.subtitle,{color:accountMuted}]}>Manage your marketplace activity and personal details.</Text>
  <View style={[s.profileCard,{backgroundColor:isDark?"#252b35":"#fff5ee",borderColor:accountLine}]}>{profile.avatarUrl?<Image source={{uri:profile.avatarUrl}} style={s.avatarImage}/>:<View style={s.avatar}><MarketIcon name="account" size={28} color="#e87520"/></View>}<View style={{flex:1}}><Text style={[s.menuTitle,{color:accountInk}]}>{profile.displayName||"Marketplace shopper"}</Text><Text style={[s.meta,{color:accountMuted}]}>{accountEmail||"Not signed in"} · {profile.location||"Location not set"}</Text></View>{isAdmin?<Text style={s.adminTag}>ADMIN</Text>:null}</View>
  {row("account",accountEmail?"Signed in":"Sign in / Register",accountEmail||"Unlock buyer and seller account features",()=>setScreen("auth"))}
  {group("SELLING & BUSINESS",<>{row("seller","Seller Centre","Apply, manage your store and publish products",()=>setScreen("seller"))}{divider}{row("advertise","Advertise","Promote your business on Malawi Market",()=>setScreen("advertiser"))}{divider}{row("drafts","Saved drafts","Local seller drafts on this device",()=>setScreen("drafts"))}</>)}
  {group("ACTIVITY",<>{row("orders","Orders","View purchases and delivery progress",()=>setScreen("orders"))}{divider}{row("notifications","Notifications",unread?unread+" unread notifications":"Order and account updates",()=>setScreen("notifications"))}</>)}
  {group("ACCOUNT",<>{row("account","Profile","Manage your account details and profile photo",()=>setScreen("profile"))}{divider}{row("settings","Settings","Notifications and language preferences",()=>setScreen("settings"))}{isAdmin?<>{divider}{row("admin","Admin dashboard","Moderate sellers, products, orders and content",()=>setScreen("admin"))}</>:null}</>)}
  {accountEmail?<AppButton label={"Sign out of "+accountEmail} variant="danger" fullWidth style={s.signOutButton} leftIcon={<MarketIcon name="account" size={18} color="#DC2626"/>} onPress={()=>Alert.alert("Sign out?","You will need to sign in again to access account features.",[{text:"Cancel"},{text:"Sign out",style:"destructive",onPress:()=>void supabase.auth.signOut()}])}/>:null}
 </>}
 {screen==="auth"&&<AuthScreen initialMode={passwordRecovery?"reset":"signin"} onBack={back} onDone={()=>{setScreen("menu");onPasswordRecoveryComplete();}}/>}
 {screen==="seller"&&<SellerPortal onOpenDrafts={async()=>{try{const raw=await AsyncStorage.getItem(KEY_DRAFTS);setDrafts(raw?JSON.parse(raw):[]);}catch{setDrafts([]);}setScreen("drafts");}} onOpenAdvertiser={()=>setScreen("advertiser")}/>}
 {screen==="admin"&&<AdminDashboard/>}
 {screen==="advertiser"&&<AdvertiserPortal/>}
 {screen==="drafts"&&<>{header("Saved drafts")}{drafts.length?drafts.map(d=><View key={d.id} style={[s.card,{backgroundColor:accountSurface,borderColor:accountLine}]}><Text style={s.menuTitle}>{d.title}</Text><Text style={s.price}>{money(Number(d.price)||0)} · {d.category}</Text><Text style={s.meta}>{d.description||"No description"}</Text><Pressable onPress={()=>Alert.alert("Delete draft?","Remove this saved draft from this device?",[{text:"Cancel"},{text:"Delete",style:"destructive",onPress:()=>void persistDrafts(drafts.filter(x=>x.id!==d.id))}])}><Text style={s.delete}>Delete draft</Text></Pressable></View>):<Text style={s.empty}>No saved drafts on this device.</Text>}</>}
 {screen==="orders"&&<>{header("Order history")}{loadingProfile?<ActivityIndicator color="#ef7b25"/>:orders.length?orders.map(o=><View key={o.id} style={[s.card,{backgroundColor:accountSurface,borderColor:accountLine}]}><Text style={s.menuTitle}>Order {String(o.id).slice(0,8).toUpperCase()}</Text><Text style={s.meta}>{new Date(o.created_at).toLocaleString()} · {String(o.status).replace(/_/g," ").toUpperCase()}</Text><Text style={s.meta}>Payment: {String(o.payment_status||"unpaid").replace(/_/g," ").toUpperCase()}</Text><Text style={s.price}>{money(Number(o.total_mwk))}</Text>{(o.market_order_items??[]).map((item:any)=><Text key={item.product_title+item.quantity} style={s.meta}>{item.quantity} × {item.product_title} · {String(item.fulfillment_status).replace(/_/g," ")}</Text>)}{(o.market_payment_attempts??[]).map((attempt:any)=><View key={attempt.provider_reference}><Text style={s.meta}>OneKhusa: {attempt.status}{attempt.timed_account_number?" · TAN "+attempt.timed_account_number:""}</Text>{attempt.expires_at?<Text style={s.meta}>TAN expires: {new Date(attempt.expires_at).toLocaleString()}</Text>:null}</View>)}{o.status==="pending_payment"?<><Pressable onPress={async()=>{const {data,error}=await supabase.functions.invoke("onekhusa-payments",{body:{action:"initiate",order_id:o.id}});if(error||data?.error)Alert.alert("Payment unavailable",data?.error||error?.message||"Try again later.");else Alert.alert("OneKhusa TAN",String(data.timed_account_number)+"\nAmount: "+money(data.amount_mwk)+"\nExpires: "+new Date(data.expires_at).toLocaleString());}}><Text style={s.action}>Get / refresh payment TAN</Text></Pressable><Pressable onPress={()=>Alert.alert("Cancel unpaid order?","This releases reserved stock.",[{text:"Keep order",style:"cancel"},{text:"Cancel order",style:"destructive",onPress:async()=>{const {error}=await supabase.rpc("cancel_market_order",{p_order_id:o.id});if(error)Alert.alert("Could not cancel",error.message);else setOrders(v=>v.map(x=>x.id===o.id?{...x,status:"cancelled",payment_status:"cancelled"}:x));}}])}><Text style={s.delete}>Cancel unpaid order</Text></Pressable></>:null}</View>):<Text style={s.empty}>Your purchases and delivery updates will appear here.</Text>}</>}
 {screen==="notifications"&&<>{header("Notifications")}<View style={s.actionsRow}><Text style={s.meta}>{unread} unread</Text><Pressable onPress={()=>void markAllRead()}><Text style={s.action}>Mark all read</Text></Pressable></View>{notifications.length?notifications.map(n=><Pressable key={n.id} onPress={()=>!n.read_at&&void markRead(n.id)} style={[s.card,{backgroundColor:accountSurface,borderColor:accountLine},!n.read_at&&s.unreadCard]}><View style={s.actionsRow}><Text style={s.menuTitle}>{n.title}</Text><Text style={s.meta}>{new Date(n.created_at).toLocaleString()}</Text></View><Text style={s.meta}>{n.body}</Text>{!n.read_at?<Text style={s.action}>Tap to mark as read</Text>:null}</Pressable>):<Text style={s.empty}>No notifications yet. Order and account updates will appear here.</Text>}</>}
 {screen==="profile"&&<>{header("Profile")}<View style={s.avatarBlock}>{profile.avatarUrl?<Image source={{uri:profile.avatarUrl}} style={s.largeAvatar}/>:<View style={s.largeAvatarPlaceholder}><MarketIcon name="account" size={58} color="#e87520"/></View>}<Pressable style={s.secondary} disabled={saving} onPress={()=>void uploadAvatar()}><Text style={s.secondaryText}>Upload profile photo</Text></Pressable></View><Text style={[s.label,{color:accountMuted}]}>Display name</Text><TextInput value={profile.displayName} onChangeText={v=>setProfile(p=>({...p,displayName:v}))} style={[s.input,{backgroundColor:isDark?"#252b35":"#f1f2f4",borderColor:accountLine,color:accountInk}]} placeholder="Your name"/><Text style={[s.label,{color:accountMuted}]}>Phone number</Text><TextInput value={profile.phone} onChangeText={v=>setProfile(p=>({...p,phone:v}))} style={[s.input,{backgroundColor:isDark?"#252b35":"#f1f2f4",borderColor:accountLine,color:accountInk}]} keyboardType="phone-pad" placeholder="+265"/><Text style={[s.label,{color:accountMuted}]}>City / District</Text><TextInput value={profile.location} onChangeText={v=>setProfile(p=>({...p,location:v}))} style={[s.input,{backgroundColor:isDark?"#252b35":"#f1f2f4",borderColor:accountLine,color:accountInk}]} placeholder="Lilongwe"/><Pressable disabled={saving} style={s.primary} onPress={()=>void saveProfile()}>{saving?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Save profile</Text>}</Pressable><Text style={s.noteText}>Sign in to sync profile details across devices. Guest profile data stays on this device.</Text></>}
 {screen==="settings"&&<>{header("Settings")}<View style={[s.settingRow,{backgroundColor:accountSurface}]}><View style={{flex:1}}><Text style={s.menuTitle}>Notifications</Text><Text style={s.meta}>In-app notification preference</Text></View><Switch value={profile.notifications} onValueChange={v=>{const next={...profile,notifications:v};setProfile(next);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}} trackColor={{true:profile.accentColor}}/></View>
 <View style={[s.settingRow,{backgroundColor:accountSurface,marginTop:8}]}><View style={{flex:1}}><Text style={s.menuTitle}>Data Saver Mode</Text><Text style={s.meta}>Reduce image data usage on slower or limited connections.</Text></View><Switch value={profile.dataSaver} onValueChange={v=>{const next={...profile,dataSaver:v};setProfile(next);onDataSaverChange(v);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}} trackColor={{true:profile.accentColor}}/></View>
 <Text style={[s.sectionTitle,{color:profile.theme==="dark"?"#f3f4f6":"#252a31"}]}>Appearance</Text>
 <Text style={[s.meta,{color:profile.theme==="dark"?"#aab2bf":"#5d6672"}]}>Choose how Malawi Market looks. Your choice is saved on this device.</Text>
 <Text style={[s.label,{color:profile.theme==="dark"?"#e5e7eb":"#414b59"}]}>Theme</Text><View style={s.pills}>{(["light","dark"] as const).map(v=><Pressable key={v} onPress={()=>{const next={...profile,theme:v};setProfile(next);onAppearanceChange(v,next.accentColor);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}} style={[s.pill,profile.theme===v&&{backgroundColor:profile.accentColor,borderColor:profile.accentColor}]}><Text style={[s.pillText,profile.theme===v&&{color:"#fff"}]}>{v==="light"?"Light":"Dark"}</Text></Pressable>)}</View>
 <Text style={[s.label,{color:profile.theme==="dark"?"#e5e7eb":"#414b59"}]}>Accent colour</Text><View style={s.colorGrid}>{accentPresets.map(item=><Pressable key={item.hex} accessibilityRole="button" accessibilityLabel={item.name+" accent colour"} onPress={()=>{const next={...profile,accentColor:item.hex};setProfile(next);onAppearanceChange(next.theme,item.hex);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}} style={[s.colorChoice,{borderColor:profile.accentColor===item.hex?item.hex:"#d1d5db"}]}><View style={[s.colorDot,{backgroundColor:item.hex,borderWidth:profile.accentColor===item.hex?3:0,borderColor:"#fff"}]}/><Text style={s.colorName}>{item.name}</Text></Pressable>)}</View>
 <Text style={[s.label,{color:profile.theme==="dark"?"#e5e7eb":"#414b59"}]}>Custom HEX colour</Text><TextInput value={hexInput} onChangeText={v=>{setHexInput(v);if(/^#[0-9a-fA-F]{6}$/.test(v)){const next={...profile,accentColor:v.toUpperCase()};setProfile(next);onAppearanceChange(next.theme,next.accentColor);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}}} autoCapitalize="characters" maxLength={7} style={[s.input,{backgroundColor:isDark?"#252b35":"#f1f2f4",borderColor:accountLine,color:accountInk}]} placeholder="#3B82F6"/>
 <Text style={s.noteText}>Enter a six-digit HEX value such as #3B82F6. Preview updates when the value is valid.</Text>
 <View style={[s.previewCard,{backgroundColor:profile.theme==="dark"?"#202124":"#f7f8fa",borderColor:profile.accentColor}]}><Text style={{color:profile.theme==="dark"?"#fff":"#202124",fontWeight:"900"}}>Live preview</Text><View style={[s.previewButton,{backgroundColor:profile.accentColor}]}><Text style={{color:"#fff",fontWeight:"900"}}>Malawi Market</Text></View><Text style={{color:profile.theme==="dark"?"#e5e7eb":"#4b5563",fontSize:11}}>Buttons and highlights use your selected accent.</Text></View>
 <Pressable style={s.resetAppearance} onPress={()=>{const next={...profile,theme:"light" as const,accentColor:"#3B82F6"};setProfile(next);onAppearanceChange("light","#3B82F6");void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify(next));}}><Text style={s.resetAppearanceText}>Reset appearance</Text></Pressable><Text style={s.label}>Language</Text><View style={s.pills}>{["English","Chichewa","Tumbuka"].map(v=><Pressable key={v} onPress={()=>{setProfile(p=>({...p,language:v}));onLanguageChange(v as MarketLanguage);void AsyncStorage.setItem(KEY_PROFILE,JSON.stringify({...profile,language:v}));}} style={[s.pill,profile.language===v&&s.pillActive]}><Text style={[s.pillText,profile.language===v&&{color:"#fff"}]}>{v}</Text></Pressable>)}</View><Text style={s.noteText}>Language preference is saved on this device. Marketplace-wide translations are being rolled out.</Text></>}
 </ScrollView>;
}
const s=StyleSheet.create({sectionTitle:{fontSize:17,fontWeight:"900",color:"#202124",marginTop:24,marginBottom:4},colorGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:5},colorChoice:{width:"30%",minHeight:62,borderWidth:2,borderRadius:12,padding:7,alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},colorDot:{width:24,height:24,borderRadius:12},colorName:{fontSize:12,fontWeight:"800",color:"#414b59",marginTop:4},previewCard:{padding:14,borderRadius:14,borderWidth:1,marginTop:15,gap:9},previewButton:{alignSelf:"flex-start",paddingHorizontal:18,paddingVertical:10,borderRadius:9},resetAppearance:{marginTop:14,padding:13,borderWidth:1,borderColor:"#d1d5db",borderRadius:10,alignItems:"center"},resetAppearanceText:{fontWeight:"900",color:"#414b59"},root:{flex:1,backgroundColor:"#FAF8F5"},content:{padding:16,paddingBottom:140},menuGroup:{borderWidth:1,borderColor:"#E8EAED",backgroundColor:"#FFFFFF",borderRadius:16,marginTop:14,paddingHorizontal:9,paddingVertical:9},groupTitle:{fontSize:10,fontWeight:"900",letterSpacing:1.1,paddingHorizontal:9,paddingTop:6,paddingBottom:3},groupDivider:{height:1,marginLeft:62},signOutButton:{marginTop:24,marginBottom:12},signOutText:{fontSize:13,fontWeight:"800",color:"#b42318"},title:{fontSize:24,fontWeight:"700",color:"#202124",marginTop:10,marginBottom:9,letterSpacing:-.6},subtitle:{fontSize:12,color:"#4b5563",marginBottom:14},back:{paddingVertical:8},backText:{color:"#F97316",fontWeight:"800"},profileCard:{backgroundColor:"#FFFFFF",borderRadius:16,padding:16,flexDirection:"row",alignItems:"center",gap:13,marginBottom:16,borderWidth:1,borderColor:"#F5E5D9"},avatar:{width:56,height:56,borderRadius:28,backgroundColor:"#ffffff",alignItems:"center",justifyContent:"center"},avatarImage:{width:42,height:42,borderRadius:22},adminTag:{fontSize:12,color:"#ffffff",fontWeight:"900"},menuRow:{backgroundColor:"#ffffff",borderRadius:12,padding:12,marginTop:0,flexDirection:"row",alignItems:"center",gap:13,borderWidth:0,borderColor:"#E8EAED"},icon:{width:42,height:42,borderRadius:13,backgroundColor:"#FFF7ED",alignItems:"center",justifyContent:"center"},menuTitle:{fontSize:13,fontWeight:"700",color:"#29292e"},meta:{fontSize:12,color:"#4b5563",marginTop:4,lineHeight:15},arrow:{fontSize:23,color:"#F97316"},card:{backgroundColor:"#ffffff",padding:15,borderRadius:14,borderWidth:1,borderColor:"#E8EAED",marginTop:10},unreadCard:{borderColor:"#F97316",borderLeftWidth:3},price:{fontSize:13,fontWeight:"900",color:"#F97316",marginTop:6},action:{fontSize:12,color:"#F97316",fontWeight:"900",marginTop:10},delete:{fontSize:12,color:"#c44",fontWeight:"800",marginTop:12},empty:{fontSize:12,color:"#4b5563",textAlign:"center",padding:24},label:{fontSize:12,fontWeight:"800",color:"#414b59",marginTop:15,marginBottom:6},input:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E8EAED",borderRadius:12,padding:14,fontSize:13,color:"#202124"},primary:{backgroundColor:"#F97316",paddingHorizontal:18,paddingVertical:14,borderRadius:14,alignItems:"center",marginTop:16,minHeight:50,justifyContent:"center",elevation:1},primaryText:{color:"#fff",fontWeight:"800",fontSize:14},secondary:{backgroundColor:"#202124",borderWidth:1,borderColor:"#202124",padding:12,borderRadius:9,alignItems:"center",marginTop:9},secondaryText:{color:"#ffffff",fontSize:12,fontWeight:"800"},avatarBlock:{alignItems:"center",marginTop:15},largeAvatar:{width:104,height:104,borderRadius:52},largeAvatarPlaceholder:{width:104,height:104,borderRadius:52,backgroundColor:"#fff1e5",alignItems:"center",justifyContent:"center"},settingRow:{backgroundColor:"#FFFFFF",padding:16,borderRadius:17,borderWidth:1,borderColor:"#ECEEF1",flexDirection:"row",alignItems:"center",marginTop:12},pills:{flexDirection:"row",gap:8,flexWrap:"wrap"},pill:{borderWidth:1,borderColor:"#E8EAED",paddingVertical:11,paddingHorizontal:15,minHeight:44,borderRadius:12,backgroundColor:"#fff"},pillActive:{backgroundColor:"#F97316",borderColor:"#F97316"},pillText:{fontSize:12,fontWeight:"700",color:"#414b59"},noteText:{fontSize:12,color:"#854d22",fontWeight:"700",lineHeight:16,marginTop:14},actionsRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}});
