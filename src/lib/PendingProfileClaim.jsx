import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';

// On sign-in, applies any profile an admin prepared for this user when inviting them.
export default function PendingProfileClaim() {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    base44.auth.isAuthenticated().then((isAuthed) => {
      if (!isAuthed) return;
      base44.functions
        .invoke('claimPendingProfile', {})
        .then((res) => {
          if (res?.data?.applied) window.location.reload();
        })
        .catch(() => {});
    });
  }, []);

  return null;
}