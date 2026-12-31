import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = { bg: '#f5f5f7', card: '#ffffff', line: '#ececef', red: '#ef3a5d', ink: '#171719', text: '#171719', muted: '#77777f', green: '#16a34a', amber: '#d97706' };

export const art = {
  logo: require('../assets/logo.png'), qr: require('../assets/qr.png'), valid: require('../assets/ticketok.png'), invalid: require('../assets/cardx.png'),
  used: require('../assets/hourglass.png'), offline: require('../assets/wifi.png'), shield: require('../assets/shield.png'), empty: require('../assets/search.png'), camera: require('../assets/phone.png'),
};

export const Title = ({ children }: { children: React.ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Muted = ({ children, center }: { children: React.ReactNode; center?: boolean }) => <Text style={[s.muted, center && { textAlign: 'center' }]}>{children}</Text>;
export const Body = ({ children }: { children: React.ReactNode }) => <Text style={s.body}>{children}</Text>;
export const Card = ({ children }: { children: React.ReactNode }) => <View style={s.card}>{children}</View>;
export const Picture = ({ name, size = 150 }: { name: keyof typeof art; size?: number }) => <Image source={art[name]} style={{ width: size, height: size, alignSelf: 'center' }} resizeMode="contain" />;

export function Button({ title, onPress, secondary, busy, disabled, icon }: { title: string; onPress: () => void; secondary?: boolean; busy?: boolean; disabled?: boolean; icon?: number }) {
  return (
    <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={onPress}
      style={({ pressed }) => [s.button, secondary && s.secondary, (disabled || pressed) && { opacity: 0.6 }, pressed && { transform: [{ scale: 0.97 }] }]}>
      {busy ? <ActivityIndicator color={secondary ? colors.ink : '#fff'} /> : <>{!!icon && <Image source={icon} style={{ width: 20, height: 20, tintColor: secondary ? colors.ink : '#fff' }} />}<Text style={[s.buttonText, secondary && { color: colors.ink }]}>{title}</Text></>}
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
  title: { color: colors.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.4 },
  body: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 28, padding: 18, gap: 8, elevation: 2 },
  button: { flexDirection: 'row', gap: 8, minHeight: 54, borderRadius: 30, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  input: { minHeight: 50, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, color: colors.text, paddingHorizontal: 14, fontSize: 15 },
});
