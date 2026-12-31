import { useState } from 'react';
import { Text, View } from 'react-native';
import { configured, supabase } from './supabase';
import { isNetworkError } from './gate';
import { Button, colors, Input, Muted, Picture, Title } from './ui';

export default function Login({ message }: { message?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(configured ? '' : 'This build has no server settings. See the README.');
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(isNetworkError(error.message) ? 'No internet. Connect and try again.' : 'Wrong email or password.');
    setBusy(false);
  }

  return (
    <View style={{ gap: 14 }}>
      <Picture name="qr" />
      <Title>Staff sign in</Title>
      {!!(error || message) && <Text accessibilityRole="alert" style={{ color: '#d61f47' }}>{error || message}</Text>}
      <Input label="Work email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@company.com" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Your password" />
      <Button title="Sign in" onPress={signIn} busy={busy} disabled={!configured || !email || !password} />
      <Muted>Accounts are created by your organiser.</Muted>
      <View style={{ height: 1, backgroundColor: colors.line }} />
    </View>
  );
}
