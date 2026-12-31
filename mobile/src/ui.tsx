import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = { bg: '#141414', card: '#1f1d1e', line: '#3a3436', red: '#E50936', text: '#fff', muted: '#a8a8a8', green: '#22c55e', amber: '#f59e0b' };

export const art = {
  logo: require('../assets/logo.png'), qr: require('../assets/qr.png'), valid: require('../assets/ticketok.png'), invalid: require('../assets/cardx.png'),
  used: require('../assets/hourglass.png'), offline: require('../assets/wifi.png'), shield: require('../assets/shield.png'), empty: require('../assets/search.png'), camera: require('../assets/phone.png'),
};

export const Title = ({ children }: { children: React.ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Muted = ({ children, center }: { children: React.ReactNode; center?: boolean }) => <Text style={[s.muted, center && { textAlign: 'center' }]}>{children}</Text>;
export const Body = ({ children }: { children: React.ReactNode }) => <Text style={s.body}>{children}</Text>;
export const Card = ({ children }: { children: React.ReactNode }) => <View style={s.card}>{children}</View>;
export const Picture = ({ name, size = 150 }: { name: keyof typeof art; size?: number }) => <Image source={art[name]} style={{ width: size, height: size, alignSelf: 'center' }} resizeMode="contain" />;

export function Button({ title, onPress, secondary, busy, disabled }: { title: string; onPress: () => void; secondary?: boolean; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={onPress}
      style={({ pressed }) => [s.button, secondary && s.secondary, (disabled || pressed) && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{title}</Text>}
    </Pressable>
  );
}

export const Input = ({ label, ...props }: { label: string } & TextInputProps) => (
  <View style={{ gap: 6 }}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#777" style={s.input} autoCapitalize="none" {...props} />
  </View>
);

const s = StyleSheet.create({
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  body: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  button: { minHeight: 52, borderRadius: 14, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  secondary: { backgroundColor: '#2c292a', borderWidth: 1, borderColor: colors.line },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  label: { color: '#c8c8c8', fontSize: 12, fontWeight: '600' },
  input: { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, color: '#fff', paddingHorizontal: 14, fontSize: 15 },
});
