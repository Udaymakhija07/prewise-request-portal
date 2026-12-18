import { NextResponse } from 'next/server';
import { resetCellsRegistry } from '@/lib/cells';
import { getStore } from '@/lib/store';

export async function POST() {
  const store = getStore();
  await store.resetDemo();
  resetCellsRegistry();
  return NextResponse.json({ ok: true, message: 'Demo workspace reset to initial seed state.' });
}
