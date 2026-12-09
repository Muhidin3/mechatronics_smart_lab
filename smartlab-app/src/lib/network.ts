import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/** true when the phone is known to have no internet. Unknown counts as online. */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(
    () =>
      NetInfo.addEventListener((state) => {
        // isInternetReachable is null while unknown; only report offline when we know it.
        setOffline(state.isConnected === false || state.isInternetReachable === false);
      }),
    [],
  );
  return offline;
}
