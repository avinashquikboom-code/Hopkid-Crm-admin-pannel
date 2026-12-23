import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canPlayOrderSound,
  notificationSoundService,
  readSoundEnabled,
  readSoundVolume,
  writeSoundEnabled,
  writeSoundVolume,
} from '@/features/pos/services/notificationSoundService';
import {
  orderNotificationService,
  type IncomingOnlineOrder,
} from '@/features/pos/services/orderNotificationService';

interface UseOrderNotificationsOptions {
  userId?: number | string | null;
  branchId?: number | null;
  branchName?: string;
}

export function useOrderNotifications({ userId, branchId, branchName }: UseOrderNotificationsOptions) {
  // Restore persisted preference synchronously BEFORE registering or playing any sound
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() =>
    readSoundEnabled(userId, branchId)
  );
  const [volume, setVolumeState] = useState<number>(() => readSoundVolume());
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [incomingOrders, setIncomingOrders] = useState<IncomingOnlineOrder[]>([]);

  // Refs prevent stale closures inside the polling listener
  const soundEnabledRef = useRef(soundEnabled);
  const volumeRef = useRef(volume);
  soundEnabledRef.current = soundEnabled;
  volumeRef.current = volume;

  // Re-sync preference only when user/branch identity changes (never resets OFF -> ON)
  useEffect(() => {
    const restored = readSoundEnabled(userId, branchId);
    setSoundEnabledState(restored);
    soundEnabledRef.current = restored;
  }, [userId, branchId]);

  const setSoundEnabled = useCallback(
    (next: boolean) => {
      soundEnabledRef.current = next;
      setSoundEnabledState(next);
      writeSoundEnabled(next, userId, branchId);
      if (next) {
        notificationSoundService.unlock();
      } else {
        notificationSoundService.stopAll();
        setAudioBlocked(false);
      }
    },
    [userId, branchId]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled(!soundEnabledRef.current);
  }, [setSoundEnabled]);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Number(next)));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    writeSoundVolume(clamped);
  }, []);

  const testSound = useCallback(async () => {
    if (!soundEnabledRef.current || !canPlayOrderSound(userId, branchId)) {
      notificationSoundService.stopAll();
      return { played: false, blocked: false };
    }
    notificationSoundService.unlock();
    const res = await notificationSoundService.playBell(volumeRef.current, { userId, branchId });
    setAudioBlocked(res.blocked);
    return res;
  }, [userId, branchId]);

  const dismissOrder = useCallback((orderId: number, orderNo: string) => {
    setIncomingOrders((prev) => prev.filter((o) => !(o.id === orderId && o.orderNo === orderNo)));
  }, []);

  const clearAll = useCallback(() => {
    setIncomingOrders([]);
  }, []);

  // Unlock browser audio on first user interaction anywhere in the POS
  useEffect(() => {
    const onFirstGesture = () => {
      notificationSoundService.unlock();
      setAudioBlocked(false);
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  // Subscribe to real-time polling service for the active POS branch
  useEffect(() => {
    const unsubscribe = orderNotificationService.subscribe((orders) => {
      setIncomingOrders((prev) => [...orders, ...prev].slice(0, 5));

      if (soundEnabledRef.current && canPlayOrderSound(userId, branchId)) {
        void notificationSoundService.playBell(volumeRef.current, { userId, branchId }).then((res) => {
          if (res.blocked) setAudioBlocked(true);
          else setAudioBlocked(false);
        });
      }
    });

    if (branchId && Number(branchId) > 0) {
      orderNotificationService.start(branchId, branchName);
    }

    return () => {
      unsubscribe();
      orderNotificationService.stop();
    };
  }, [userId, branchId, branchName]);

  return {
    soundEnabled,
    toggleSound,
    setSoundEnabled,
    volume,
    setVolume,
    testSound,
    audioBlocked,
    incomingOrders,
    dismissOrder,
    clearAll,
  };
}
