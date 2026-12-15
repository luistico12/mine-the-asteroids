import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, TUNING } from './config.js';

// Every network call resolves. A dead connection never throws into the game
// loop and never writes to the console.
//
// The runs table keeps its columns from the first version:
//   ore_mined        = mined volume in m³
//   wave             = days used
//   duration_seconds = seconds inside the rock
//   money            = earned money
export class Net {
  constructor({ save, persist }) {
    this.save = save;
    this.persist = persist;
    this.client = null;
    this.session = null;
    this.status = 'idle';
    this.lastError = null;
    this.flushing = false;
  }

  get online() {
    return this.status === 'online';
  }

  get reachable() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  goOffline() {
    this.status = 'offline';
    try {
      this.client?.auth.stopAutoRefresh();
    } catch {
      /* client not ready */
    }
  }

  goOnline() {
    try {
      this.client?.auth.startAutoRefresh();
    } catch {
      /* client not ready */
    }
  }

  async init() {
    if (!this.reachable) {
      this.status = 'offline';
      return this;
    }
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
      this.status = 'offline';
      return this;
    }
    try {
      this.client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
      const { data } = await this.client.auth.getSession();
      this.session = data?.session ?? null;
      if (!this.session) {
        const { data: signIn, error } = await this.client.auth.signInAnonymously();
        if (error) throw error;
        this.session = signIn?.session ?? null;
      }
      if (!this.session?.user?.id) throw new Error('Keine Sitzung');
      this.status = 'online';
      this.lastError = null;
      await this.ensureProfile();
      await this.flushQueue();
    } catch (error) {
      this.status = 'offline';
      this.lastError = error instanceof Error ? error.message : String(error);
    }
    return this;
  }

  userId() {
    return this.session?.user?.id ?? null;
  }

  defaultName() {
    return `Miner-${(this.userId() || '0000').slice(0, 4)}`;
  }

  async ensureProfile(name = '') {
    if (!this.client || !this.userId()) return false;
    const display = name && name.length >= 2 ? name : this.defaultName();
    try {
      const { error } = await this.client
        .from('profiles')
        .upsert({ id: this.userId(), display_name: display }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return true;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return false;
    }
  }

  async saveName(name) {
    if (!this.client || !this.userId() || !this.reachable) return { ok: false, reason: 'offline' };
    try {
      const { error } = await this.client
        .from('profiles')
        .upsert({ id: this.userId(), display_name: name }, { onConflict: 'id' });
      if (error) throw error;
      return { ok: true };
    } catch (error) {
      this.status = 'offline';
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: 'offline' };
    }
  }

  async submitRun(run) {
    if (!this.client || !this.userId() || !this.reachable) return { ok: false, reason: 'offline' };
    try {
      const { error } = await this.client.from('runs').insert({
        user_id: this.userId(),
        money: Math.max(0, Math.floor(run.money)),
        wave: Math.max(1, Math.floor(run.days)),
        ore_mined: Math.max(0, Math.floor(run.volume)),
        duration_seconds: Math.max(0, Math.round(run.duration_seconds)),
      });
      if (error) throw error;
      this.status = 'online';
      return { ok: true };
    } catch (error) {
      this.status = 'offline';
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: 'offline' };
    }
  }

  async flushQueue() {
    if (this.flushing) return { sent: 0, left: this.save.pendingRuns.length };
    if (!this.reachable) {
      this.status = 'offline';
      return { sent: 0, left: this.save.pendingRuns.length };
    }
    if (!this.client || !this.userId() || !this.save.pendingRuns.length) {
      return { sent: 0, left: this.save.pendingRuns.length };
    }
    this.flushing = true;
    let sent = 0;
    try {
      const ready = await this.ensureProfile(this.save.name);
      if (!ready) return { sent: 0, left: this.save.pendingRuns.length };
      const queue = [...this.save.pendingRuns];
      for (const run of queue) {
        const result = await this.submitRun(run);
        if (!result.ok) break;
        this.save.pendingRuns.shift();
        sent += 1;
      }
      if (sent > 0) this.persist();
    } finally {
      this.flushing = false;
    }
    return { sent, left: this.save.pendingRuns.length };
  }

  async leaderboard() {
    if (!this.client || !this.reachable) {
      this.status = 'offline';
      return { ok: false, reason: 'offline', entries: [] };
    }
    try {
      const { data, error } = await this.client
        .from('runs')
        .select('id, user_id, money, wave, ore_mined, duration_seconds, created_at')
        .gte('ore_mined', TUNING.minRankedVolume)
        .order('ore_mined', { ascending: false })
        .limit(TUNING.maxLeaders);
      if (error) throw error;
      const runs = (Array.isArray(data) ? data : []).filter(
        (run) => (Number(run.ore_mined) || 0) >= TUNING.minRankedVolume,
      );
      const ids = [...new Set(runs.map((run) => run.user_id).filter(Boolean))];
      let names = new Map();
      if (ids.length) {
        const { data: profiles, error: profileError } = await this.client
          .from('profiles')
          .select('id, display_name')
          .in('id', ids);
        if (!profileError && Array.isArray(profiles)) {
          names = new Map(profiles.map((profile) => [profile.id, profile.display_name]));
        }
      }
      this.status = 'online';
      if (this.save.pendingRuns.length) this.flushQueue();
      return {
        ok: true,
        entries: runs.map((run) => ({
          id: run.id,
          name: names.get(run.user_id) || 'Miner',
          volume: Number(run.ore_mined) || 0,
          days: Number(run.wave) || 1,
          money: Number(run.money) || 0,
          duration: Number(run.duration_seconds) || 0,
          createdAt: run.created_at || '',
          mine: run.user_id === this.userId(),
        })),
      };
    } catch (error) {
      this.status = 'offline';
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: 'offline', entries: [] };
    }
  }
}
