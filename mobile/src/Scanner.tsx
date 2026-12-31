import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, Vibration, View } from 'react-native';
import { scanTicket, type Outcome } from './gate';
import { supabase } from './supabase';
import { Body, Button, colors, Muted, Picture, Title } from './ui';

const screens = {
  valid: { picture: 'valid', colour: colors.green, title: 'VALID · LET IN' },
  already_used: { picture: 'used', colour: colors.amber, title: 'ALREADY USED' },
  invalid: { picture: 'invalid', colour: colors.red, title: 'INVALID TICKET' },
  offline: { picture: 'offline', colour: colors.red, title: 'NO INTERNET' },
  unauthorized: { picture: 'shield', colour: colors.red, title: 'NOT ALLOWED' },
  expired: { picture: 'shield', colour: colors.amber, title: 'SESSION EXPIRED' },
  error: { picture: 'invalid', colour: colors.red, title: 'COULD NOT CHECK' },
} as const;

export default function Scanner({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [checking, setChecking] = useState(false);
  const [outcome, setOutcome] = useState<{ code: string; value: Outcome }>();
  const lock = useRef(false); // the camera fires many times a second: handle one code at a time

  async function check(code: string) {
    if (lock.current) return;
    lock.current = true;
    setChecking(true);
    const value = await scanTicket(eventId, code);
    Vibration.vibrate(value.result === 'valid' ? 100 : [0, 250, 120, 250]);
    setOutcome({ code, value });
    setChecking(false);
  }
  const next = () => { setOutcome(undefined); lock.current = false; };

  if (checking) return <View style={s.centre}><ActivityIndicator size="large" color={colors.red} /><Title>Checking ticket…</Title><Muted>Do not let the guest in yet.</Muted></View>;

  if (outcome) {
    const { value, code } = outcome;
    const screen = screens[value.result];
    return (
      <View style={[s.centre, s.result, { borderColor: screen.colour }]} accessibilityRole="alert">
        <Picture name={screen.picture} size={170} />
        <Text style={[s.verdict, { color: screen.colour }]}>{screen.title}</Text>
        {value.result === 'valid' && <Body>{value.holder} · Seat {value.seat}</Body>}
        {value.result === 'already_used' && <Body>Seat {value.seat} entered at {new Date(value.used_at!).toLocaleTimeString()} · {value.used_gate}</Body>}
        {value.result === 'invalid' && <Muted center>Unknown, cancelled, or a ticket for another event. Do not let in.</Muted>}
        {value.result === 'offline' && <Muted center>This ticket is NOT verified. Do not let in until it is checked online.</Muted>}
        {value.result === 'unauthorized' && <Muted center>You are no longer assigned to this event. Speak to your organiser.</Muted>}
        {value.result === 'expired' && <Muted center>Sign in again, then scan this ticket. Do not let in yet.</Muted>}
        {value.result === 'expired' && <Button title="Sign in again" onPress={() => supabase.auth.signOut()} />}
        {value.result === 'error' && <Muted center>{value.message}</Muted>}
        {(value.result === 'offline' || value.result === 'error') && <Button title="Try this ticket again" onPress={() => { lock.current = false; setOutcome(undefined); check(code); }} />}
        <Button title="Scan next ticket" onPress={next} />
        <Button title="Back to dashboard" secondary onPress={onDone} />
      </View>
    );
  }

  if (!permission) return <ActivityIndicator color={colors.red} />;
  if (!permission.granted) {
    return (
      <View style={{ gap: 14 }}>
        <Picture name="camera" />
        <Title>Camera access needed</Title>
        <Muted>The camera is only used to read ticket QR codes.</Muted>
        <Button title={permission.canAskAgain ? 'Allow camera' : 'Open phone settings'} onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())} />
        <Button title="Back" secondary onPress={onDone} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <Title>Scan ticket</Title>
      <View style={s.camera}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => check(data)} />
        <View style={s.frame} />
      </View>
      <Muted center>Hold the QR code inside the square.</Muted>
      <Button title="Back to dashboard" secondary onPress={onDone} />
    </View>
  );
}

const s = StyleSheet.create({
  centre: { flex: 1, justifyContent: 'center', alignItems: 'stretch', gap: 14 },
  result: { borderWidth: 3, borderRadius: 24, padding: 20, alignItems: 'stretch' },
  verdict: { fontSize: 28, fontWeight: '900', textAlign: 'center' },
  camera: { flex: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, borderWidth: 3, borderColor: colors.red, borderRadius: 20 },
});
