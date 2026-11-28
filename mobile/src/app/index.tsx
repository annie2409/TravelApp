import { Redirect } from 'expo-router';

/** Authenticated landing — trips dashboard (web `/dashboard` parity). */
export default function Index() {
  return <Redirect href="/dashboard" />;
}
