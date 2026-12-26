import { Redirect } from 'expo-router';

// Both native share targets open wandersync://expo-sharing. The authenticated
// library reads the payload on focus, keeping private URLs out of navigation.
export default function IncomingShare() {
  return <Redirect href="/places" />;
}
