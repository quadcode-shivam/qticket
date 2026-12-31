import type { Session } from '@supabase/supabase-js';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Pressable, RefreshControl, ScrollView, StatusBar as NativeStatusBar, StyleSheet, Text, View } from 'react-native';
import { gateStats, isNetworkError, myAssignments, scanHistory, type Assignment, type LogRow } from './src/gate';
import Login from './src/Login';
import Scanner from './src/Scanner';
import { supabase } from './src/supabase';
import { Body, Button, Card, colors, Muted, Picture, Title } from './src/ui';

// Sign in → choose an event → event (scan, history) → back to all events. Log out lives in Profile.
type Screen = 'events' | 'event' | 'scan' | 'history' | 'profile';
type Profile = { full_name: string; email: string };

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string) => new Date(iso).toLocaleString();
const initials = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {session === undefined ? (
        <View style={s.splash}><Picture name="logo" size={120} /><Title>QTicket</Title><ActivityIndicator color={colors.red} /></View>
      ) : session ? (
        <Gate userId={session.user.id} onDenied={async (m) => { setNotice(m); await supabase.auth.signOut(); }} />
      ) : (
        <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"><Login message={notice} /></ScrollView>
      )}
    </View>
  );
}

/** Everything after sign-in. Only active gate staff get past the profile check. */
function Gate({ userId, onDenied }: { userId: string; onDenied: (message: string) => void }) {
  const [screen, setScreen] = useState<Screen>('events');
  const [profile, setProfile] = useState<Profile>();
  const [assignments, setAssignments] = useState<Assignment[]>();
  const [eventId, setEventId] = useState<string>();
  const [stats, setStats] = useState<{ sold: number; checked_in: number }>();
  const [history, setHistory] = useState<LogRow[]>([]);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const current = assignments?.find((a) => a.events.id === eventId);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.from('profiles').select('full_name, email, role, disabled').eq('id', userId).single();
      if (error) throw error;
      if (data.role !== 'staff' || data.disabled) return onDenied('This account is not active gate staff.');
      setProfile({ full_name: data.full_name, email: data.email });
      const list = await myAssignments();
      // live events first, then by date
      list.sort((a, b) => Number(b.events.status === 'live') - Number(a.events.status === 'live') || a.events.starts_at.localeCompare(b.events.starts_at));
      setAssignments(list);
      if (eventId && list.some((a) => a.events.id === eventId)) {
        setStats(await gateStats(eventId));
        setHistory(await scanHistory(eventId));
      }
      setProblem('');
    } catch (e) {
      const message = (e as { message?: string }).message ?? '';
      setProblem(isNetworkError(message) ? 'No internet. Tickets cannot be checked until you are back online.' : message);
    } finally {
      setBusy(false);
    }
  }, [userId, eventId]);

  useEffect(() => { load(); }, [load, screen]);

  const open = (id: string) => { setEventId(id); setStats(undefined); setHistory([]); setScreen('event'); };
  const back = useCallback(() => setScreen(screen === 'scan' || screen === 'history' ? 'event' : 'events'), [screen]);

  // Android back button goes one screen back; on the event list it closes the app as usual
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (screen === 'events') return false; back(); return true; });
    return () => sub.remove();
  }, [screen, back]);

  if (screen === 'scan' && eventId) return <View style={s.page}><Scanner eventId={eventId} onDone={() => setScreen('event')} /></View>;

  return (
    <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={busy && !!assignments} onRefresh={load} tintColor={colors.red} />}>
      <View style={s.header}>
        {screen === 'events' ? (
          <View style={s.brand}><Picture name="logo" size={40} /><Text style={s.brandText}>QTicket Gate</Text></View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={({ pressed }) => [s.back, pressed && s.pressed]}>
            <Text style={s.backText}>‹  {screen === 'history' ? 'Event' : 'All events'}</Text>
          </Pressable>
        )}
        {screen !== 'profile' && !!profile && (
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => setScreen('profile')} style={({ pressed }) => [s.avatar, pressed && s.pressed]}>
            <Text style={s.avatarText}>{initials(profile.full_name)}</Text>
          </Pressable>
        )}
      </View>

      {!!problem && <Card><Picture name="offline" size={90} /><Body>{problem}</Body><Button title="Retry" onPress={load} /></Card>}

      {screen === 'events' && (!assignments ? (!problem && <ActivityIndicator color={colors.red} />) : (
        <>
          <Text style={s.heading}>Choose event</Text>
          <Muted>{assignments.length} assigned to you. Pick the one you are checking in.</Muted>
          {assignments.map((a) => {
            const date = new Date(a.events.starts_at);
            return (
              <Pressable key={a.events.id} accessibilityRole="button" accessibilityLabel={a.events.title} onPress={() => open(a.events.id)} style={({ pressed }) => [s.row, pressed && s.pressed]}>
                <View style={s.date}><Text style={s.day}>{date.getDate()}</Text><Text style={s.month}>{months[date.getMonth()]}</Text></View>
                <View style={s.rowText}>
                  <Text style={s.rowTitle} numberOfLines={1}>{a.events.title}</Text>
                  <Text style={s.rowSub} numberOfLines={1}>{a.events.venue} · {a.gate}</Text>
                  <Status value={a.events.status} />
                </View>
                <Text style={s.chevron}>›</Text>
              </Pressable>
            );
          })}
          {!assignments.length && <Card><Picture name="empty" size={110} /><Body>No event is assigned to you yet.</Body></Card>}
        </>
      ))}

      {screen === 'event' && (current ? (
        <>
          <View style={s.hero}>
            <Status value={current.events.status} />
            <Text style={s.heroTitle}>{current.events.title}</Text>
            <Text style={s.heroSub}>{when(current.events.starts_at)}</Text>
            <Text style={s.heroSub}>{current.events.venue} · {current.gate}</Text>
          </View>
          <Card>
            <Muted>Checked in</Muted>
            <Title>{stats ? `${stats.checked_in} of ${stats.sold} sold` : '—'}</Title>
            <View style={s.bar}><View style={[s.fill, { width: `${stats?.sold ? (stats.checked_in / stats.sold) * 100 : 0}%` }]} /></View>
          </Card>
          <Pressable accessibilityRole="button" accessibilityLabel="Scan ticket" disabled={current.events.status !== 'live'} onPress={() => setScreen('scan')}
            style={({ pressed }) => [s.scan, current.events.status !== 'live' && s.scanOff, pressed && s.pressed]}>
            <Image source={require('./assets/tab-scan.png')} style={s.scanIcon} />
            <Text style={s.scanText}>{current.events.status === 'live' ? 'Scan ticket' : 'Scanning is closed'}</Text>
          </Pressable>
          <Button title="Scan history" icon={require('./assets/tab-history.png')} secondary onPress={() => setScreen('history')} />
        </>
      ) : <Card><Body>This event is no longer assigned to you.</Body></Card>)}

      {screen === 'history' && (
        <>
          <Text style={s.heading}>Scan history</Text>
          <Muted>Your last 100 scans for this event.</Muted>
          {history.map((h) => (
            <Card key={h.id}>
              <Text style={{ color: h.result === 'valid' ? colors.green : h.result === 'already_used' ? colors.amber : '#d61f47', fontWeight: '700' }}>{h.result.replace('_', ' ').toUpperCase()}</Text>
              <Muted>{when(h.scanned_at)}</Muted>
            </Card>
          ))}
          {!history.length && <Muted>No scans yet.</Muted>}
        </>
      )}

      {screen === 'profile' && !!profile && (
        <>
          <View style={s.profile}>
            <View style={s.bigAvatar}><Text style={s.bigAvatarText}>{initials(profile.full_name)}</Text></View>
            <Title>{profile.full_name}</Title>
            <Muted>{profile.email}</Muted>
            <Text style={[s.chip, s.chipLive, { alignSelf: 'center' }]}>Gate staff</Text>
          </View>
          <Button title="Log out" icon={require('./assets/tab-logout.png')} onPress={() => supabase.auth.signOut()} />
        </>
      )}
    </ScrollView>
  );
}

const Status = ({ value }: { value: string }) => <Text style={[s.chip, value === 'live' ? s.chipLive : s.chipOff]}>{value.toUpperCase()}</Text>;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: NativeStatusBar.currentHeight ?? 24, paddingBottom: 24 },
  page: { flexGrow: 1, padding: 20, gap: 14 },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { fontSize: 18, fontWeight: '800', color: colors.ink },
  back: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  backText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  heading: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, elevation: 2 },
  date: { width: 56, height: 62, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  day: { color: '#fff', fontSize: 20, fontWeight: '800' },
  month: { color: '#c9c9d1', fontSize: 11, fontWeight: '700' },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowSub: { fontSize: 13, color: colors.muted },
  chevron: { fontSize: 28, color: colors.muted },
  chip: { alignSelf: 'flex-start', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, fontSize: 11, fontWeight: '800' },
  chipLive: { backgroundColor: '#dcfce7', color: '#15803d' },
  chipOff: { backgroundColor: '#ffe4ea', color: '#d61f47' },
  hero: { backgroundColor: colors.ink, borderRadius: 28, padding: 22, gap: 8 },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { color: '#c9c9d1', fontSize: 14 },
  bar: { height: 8, borderRadius: 8, backgroundColor: '#e4e4e8' },
  fill: { height: 8, borderRadius: 8, backgroundColor: colors.red },
  scan: { minHeight: 150, borderRadius: 32, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', gap: 10, elevation: 6 },
  scanOff: { backgroundColor: '#9a9aa2', elevation: 0 },
  scanIcon: { width: 48, height: 48, tintColor: '#fff' },
  scanText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  profile: { alignItems: 'center', gap: 8, padding: 28, borderRadius: 28, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  bigAvatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  bigAvatarText: { color: '#fff', fontSize: 30, fontWeight: '800' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
