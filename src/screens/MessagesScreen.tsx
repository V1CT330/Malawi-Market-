import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, Alert
} from "react-native";
import { supabase } from "../lib/supabase";
import { MarketIcon } from "../components/MarketIcon";

type Conversation = {
  id: string;
  buyer_user_id: string;
  seller_user_id: string;
  product_id: string;
  last_message_at: string;
  product?: { title?: string } | null;
  seller?: { name?: string } | null;
};
type Message = {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

const timeLabel = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
};

export function MessagesScreen({ initialProductId, onInitialProductHandled }: {
  initialProductId?: string | null;
  onInitialProductHandled?: () => void;
}) {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const activeConversation = useMemo(
    () => conversations.find(item => item.id === activeId) ?? null,
    [conversations, activeId]
  );

  const loadConversations = useCallback(async (uid: string) => {
    const { data, error: queryError } = await supabase
      .from("market_conversations")
      .select("id,buyer_user_id,seller_user_id,product_id,last_message_at,product:market_products(title),seller:market_sellers(name)")
      .or("buyer_user_id.eq." + uid + ",seller_user_id.eq." + uid)
      .order("last_message_at", { ascending: false });
    if (queryError) throw queryError;
    setConversations((data ?? []) as unknown as Conversation[]);
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    const { data, error: queryError } = await supabase
      .from("market_messages")
      .select("id,conversation_id,sender_user_id,body,created_at,read_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (queryError) throw queryError;
    setMessages((data ?? []) as Message[]);
    await supabase.rpc("mark_market_conversation_read", { p_conversation_id: conversationId });
  }, []);

  const openProductConversation = useCallback(async (productId: string, uid: string) => {
    const { data, error: rpcError } = await supabase.rpc("start_market_conversation", { p_product_id: productId });
    if (rpcError) throw rpcError;
    const conversationId = typeof data === "string" ? data : (data as any)?.id;
    if (!conversationId) throw new Error("The conversation could not be created.");
    await loadConversations(uid);
    setActiveId(conversationId);
    await loadMessages(conversationId);
  }, [loadConversations, loadMessages]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!mounted) return;
        if (!user) {
          setError("Sign in to view and send buyer-seller messages.");
          setLoading(false);
          return;
        }
        setUserId(user.id);
        await loadConversations(user.id);
      } catch (e: any) {
        if (mounted) setError(e?.message || "Could not load conversations.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [loadConversations]);

  useEffect(() => {
    if (!initialProductId || !userId) return;
    let mounted = true;
    setLoading(true);
    openProductConversation(initialProductId, userId)
      .catch((e: any) => { if (mounted) Alert.alert("Unable to start chat", e?.message || "Please try again."); })
      .finally(() => {
        if (mounted) setLoading(false);
        onInitialProductHandled?.();
      });
    return () => { mounted = false; };
  }, [initialProductId, userId, openProductConversation, onInitialProductHandled]);

  useEffect(() => {
    if (!activeId) return;
    void loadMessages(activeId).catch((e: any) => setError(e?.message || "Could not load messages."));
    const channel = supabase.channel("market-chat-" + activeId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "market_messages",
        filter: "conversation_id=eq." + activeId
      }, () => { void loadMessages(activeId); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeId, loadMessages]);

  const send = async () => {
    const body = draft.trim();
    if (!body || !activeId || sending) return;
    if (body.length > 4000) {
      Alert.alert("Message too long", "Messages must be 4,000 characters or fewer.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const { error: insertError } = await supabase.from("market_messages").insert({
        conversation_id: activeId, sender_user_id: userId, body
      });
      if (insertError) throw insertError;
      setDraft("");
      await loadMessages(activeId);
      await loadConversations(userId);
    } catch (e: any) {
      setError(e?.message || "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  if (loading && !conversations.length && !activeId) {
    return <View style={styles.center}><ActivityIndicator color="#F26522" /><Text style={styles.muted}>Loading messages…</Text></View>;
  }

  if (!userId) {
    return <View style={styles.center}><View style={styles.iconBubble}><MarketIcon name="message-circle" size={30} color="#F26522" /></View><Text style={styles.heading}>Messages</Text><Text style={styles.muted}>{error || "Sign in to access your conversations."}</Text></View>;
  }

  return (
    <View style={styles.page}>
      {activeId ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.threadHeader}>
            <Pressable onPress={() => { setActiveId(null); setMessages([]); }} style={styles.back}><Text style={styles.backGlyph}>‹</Text></Pressable>
            <View style={styles.flex}>
              <Text numberOfLines={1} style={styles.threadTitle}>{activeConversation?.seller?.name || activeConversation?.product?.title || "Marketplace conversation"}</Text>
              <Text numberOfLines={1} style={styles.threadSubtitle}>{activeConversation?.product?.title || "Malawi Market"}</Text>
            </View>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <FlatList
            style={styles.flex}
            data={messages}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.messageList}
            renderItem={({ item }) => {
              const mine = item.sender_user_id === userId;
              return <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.bubbleText, mine && styles.mineText]}>{item.body}</Text>
                <Text style={[styles.messageTime, mine && styles.mineTime]}>{timeLabel(item.created_at)}</Text>
              </View>;
            }}
            ListEmptyComponent={<Text style={styles.muted}>No messages yet. Start the conversation.</Text>}
          />
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message…"
              placeholderTextColor="#8A8179"
              multiline
              maxLength={4000}
              style={styles.input}
            />
            <Pressable disabled={!draft.trim() || sending} onPress={() => void send()} style={[styles.send, (!draft.trim() || sending) && styles.sendDisabled]}>
              {sending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendGlyph}>↑</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <ScrollView contentContainerStyle={styles.listPage}>
          <Text style={styles.heading}>Messages</Text>
          <Text style={styles.muted}>Your conversations with buyers and sellers.</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {conversations.length ? conversations.map(item => {
            const isSeller = item.seller_user_id === userId;
            return <Pressable key={item.id} onPress={() => setActiveId(item.id)} style={styles.conversation}>
              <View style={styles.avatar}><MarketIcon name="store" size={21} color="#F26522" /></View>
              <View style={styles.flex}>
                <Text style={styles.conversationTitle}>{isSeller ? "Buyer" : item.seller?.name || "Seller"}</Text>
                <Text numberOfLines={1} style={styles.conversationProduct}>{item.product?.title || "Marketplace listing"}</Text>
              </View>
              <Text style={styles.conversationTime}>{timeLabel(item.last_message_at)}</Text>
            </Pressable>;
          }) : <View style={styles.empty}>
            <View style={styles.iconBubble}><MarketIcon name="message-circle" size={30} color="#F26522" /></View>
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.muted}>Open a live product listing and select “Message seller” to start a conversation.</Text>
          </View>}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"#FAF6F0"},
  flex:{flex:1,minWidth:0},
  center:{flex:1,alignItems:"center",justifyContent:"center",padding:28,gap:12,backgroundColor:"#FAF6F0"},
  listPage:{padding:16,paddingBottom:32},
  heading:{fontSize:24,fontWeight:"800",color:"#242424",marginBottom:5},
  muted:{fontSize:13,lineHeight:19,color:"#756D66",textAlign:"center",marginTop:5},
  error:{color:"#B42318",fontSize:12,paddingHorizontal:16,paddingVertical:8},
  iconBubble:{width:62,height:62,borderRadius:31,backgroundColor:"#FFF0E6",alignItems:"center",justifyContent:"center",marginBottom:8},
  conversation:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"#FFFFFF",borderRadius:14,padding:13,marginTop:10,borderWidth:1,borderColor:"#EAE2D6"},
  avatar:{width:44,height:44,borderRadius:22,backgroundColor:"#FFF0E6",alignItems:"center",justifyContent:"center"},
  conversationTitle:{fontSize:14,fontWeight:"800",color:"#262626"},
  conversationProduct:{fontSize:12,color:"#756D66",marginTop:3},
  conversationTime:{fontSize:10,color:"#8A8179"},
  empty:{alignItems:"center",padding:30,marginTop:45},
  emptyTitle:{fontSize:17,fontWeight:"800",color:"#292929",marginTop:4},
  threadHeader:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#EAE2D6",backgroundColor:"#FFFFFF"},
  back:{width:36,height:36,alignItems:"center",justifyContent:"center"},
  backGlyph:{fontSize:30,lineHeight:34,color:"#292929"},
  sendGlyph:{fontSize:23,lineHeight:26,fontWeight:"800",color:"#FFFFFF"},
  threadTitle:{fontSize:15,fontWeight:"800",color:"#262626"},
  threadSubtitle:{fontSize:11,color:"#756D66",marginTop:2},
  messageList:{padding:14,gap:10,flexGrow:1,justifyContent:"flex-end"},
  bubble:{maxWidth:"84%",paddingHorizontal:13,paddingVertical:10,borderRadius:16},
  mine:{alignSelf:"flex-end",backgroundColor:"#F26522",borderBottomRightRadius:4},
  theirs:{alignSelf:"flex-start",backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#EAE2D6",borderBottomLeftRadius:4},
  bubbleText:{fontSize:14,lineHeight:20,color:"#292929"},
  mineText:{color:"#FFFFFF"},
  messageTime:{fontSize:9,color:"#8A8179",marginTop:5,textAlign:"right"},
  mineTime:{color:"#FFE2D2"},
  composer:{flexDirection:"row",alignItems:"flex-end",gap:8,padding:10,backgroundColor:"#FFFFFF",borderTopWidth:1,borderTopColor:"#EAE2D6"},
  input:{flex:1,maxHeight:110,minHeight:42,borderRadius:20,backgroundColor:"#FAF6F0",paddingHorizontal:14,paddingTop:10,paddingBottom:10,color:"#292929",fontSize:14},
  send:{width:42,height:42,borderRadius:21,backgroundColor:"#F26522",alignItems:"center",justifyContent:"center"},
  sendDisabled:{opacity:0.45}
});
