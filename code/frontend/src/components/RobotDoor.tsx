// The robot appears throughout the signed-in experience, but never during placement or assessment screens.
// Unit pages are excluded because their route also hosts the unit examination state.
import { Suspense, lazy } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';

const RobotDock = lazy(() => import('./RobotDock').then((m) => ({ default: m.RobotDock })));

export function robotDoorOpen(pathname: string): boolean {
  if (pathname === '/bot' || pathname.startsWith('/bot/')) return false;
  if (pathname === '/learn/placement' || pathname === '/learn/level-test' || pathname.startsWith('/learn/unit/')) return false;
  return true;
}

export function RobotDoor() {
  const { pathname } = useLocation();
  const { status } = useAuth();
  if (status !== 'in' || !robotDoorOpen(pathname)) return null;
  return <Suspense fallback={null}><RobotDock /></Suspense>;
}
