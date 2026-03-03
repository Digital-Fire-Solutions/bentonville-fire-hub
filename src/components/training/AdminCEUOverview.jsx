import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Users, Award, AlertTriangle, Clock, TrendingUp, Search, Filter, ChevronDown, ChevronRight, CheckCircle } from 'lucide-react';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Badge } from '../ui/badge';
import GlassCard from '../ui/GlassCard';
import { differenceInDays, format, isAfter, isBefore } from 'date-fns';

const TRAINING_TYPES = ['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'];
const TYPE_COLORS = {
  EMS: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Fire: 'bg-red-500/20 text-red-300 border-red-500/30',
  HazMat: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  TRT: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  General: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  Leadership: 'bg-green-500/20 text-green-300 border-green-500/30',
};

const MIN_HOURS_THRESHOLD = 12; // hours per year considered "lacking"

function UserCEURow({ user, ceuRecords, certifications }) {
  const [expanded, setExpanded] = useState(false);
  const now = new Date();

  const userRecords = ceuRecords.filter(r => r.user_email === user.email);
  const userCerts = certifications.filter(c => c.user_email === user.email);
  const totalHours = userRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);

  const byType = TRAINING_TYPES.reduce((acc, t) => {
    acc[t] = userRecords.filter(r => r.training_type === t).reduce((s, r) => s + r.ceu_hours, 0);
    return acc;
  }, {});

  const expiredCerts = userCerts.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
  const expiringSoon = userCerts.filter(c => {
    if (!c.expiration_date) return false;
    const days = differenceInDays(new Date(c.expiration_date), now);
    return days >= 0 && days <= 60;
  });

  const isLacking = totalHours < MIN_HOURS_THRESHOLD;
  const hasAlerts = expiredCerts.length > 0 || expiringSoon.length > 0;

  return (
    <div className="border border-white/5 rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-4 hover:bg-white/3 transition-colors text-left"
      >
        <div className="flex-1 min-w-0 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">{(user.full_name || user.email).charAt(0).toUpperCase()}</span>
          </div>
          <div className="min-w-0">
            <p className="text-white font-medium truncate">{user.full_name || user.email}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Total hours */}
          <div className="text-right hidden sm:block">
            <p className={`font-bold text-lg ${isLacking ? 'text-red-400' : 'text-emerald-400'}`}>{totalHours.toFixed(1)}h</p>
            <p className="text-xs text-slate-500">CEU hrs</p>
          </div>

          {/* Certs count */}
          <div className="text-right hidden sm:block">
            <p className="font-bold text-lg text-white">{userCerts.length}</p>
            <p className="text-xs text-slate-500">certs</p>
          </div>

          {/* Status badges */}
          <div className="flex gap-1">
            {isLacking && <span className="text-xs px-2 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/25 hidden sm:block">Low Hours</span>}
            {expiredCerts.length > 0 && <span className="text-xs px-2 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">{expiredCerts.length} Expired</span>}
            {expiringSoon.length > 0 && <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/15 text-yellow-400 border border-yellow-500/25">{expiringSoon.length} Expiring</span>}
            {!isLacking && !hasAlerts && <CheckCircle className="w-4 h-4 text-green-400" />}
          </div>

          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4 bg-slate-900/40">
          {/* Mobile stats */}
          <div className="flex gap-4 sm:hidden">
            <div><p className={`font-bold text-xl ${isLacking ? 'text-red-400' : 'text-emerald-400'}`}>{totalHours.toFixed(1)}h</p><p className="text-xs text-slate-400">Total CEUs</p></div>
            <div><p className="font-bold text-xl text-white">{userCerts.length}</p><p className="text-xs text-slate-400">Certifications</p></div>
          </div>

          {/* CEU by type */}
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Hours by Category</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TRAINING_TYPES.map(t => (
                <div key={t} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-1.5">
                  <span className={`text-xs px-1.5 py-0.5 rounded border ${TYPE_COLORS[t]}`}>{t}</span>
                  <span className="text-white text-sm font-semibold">{byType[t] || 0}h</span>
                </div>
              ))}
            </div>
          </div>

          {/* Certifications */}
          {userCerts.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Certifications</p>
              <div className="space-y-2">
                {userCerts.map(c => {
                  const days = c.expiration_date ? differenceInDays(new Date(c.expiration_date), now) : null;
                  const isExp = days !== null && days < 0;
                  const isWarn = days !== null && days >= 0 && days <= 60;
                  return (
                    <div key={c.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2">
                      <div>
                        <p className="text-white text-sm">{c.certification_name}</p>
                        {c.certifying_body && <p className="text-xs text-slate-400">{c.certifying_body}</p>}
                      </div>
                      {days !== null && (
                        <span className={`text-xs font-semibold ${isExp ? 'text-red-400' : isWarn ? 'text-yellow-400' : 'text-green-400'}`}>
                          {isExp ? `Exp. ${Math.abs(days)}d ago` : `${days}d left`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent records */}
          {userRecords.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Recent Training ({userRecords.length} records)</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {[...userRecords].sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date)).slice(0, 8).map(r => (
                  <div key={r.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-1.5">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${TYPE_COLORS[r.training_type] || TYPE_COLORS.General}`}>{r.training_type}</span>
                      <span className="text-sm text-white truncate">{r.training_title}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      {r.is_verified && <CheckCircle className="w-3 h-3 text-green-400" />}
                      <span className="text-emerald-400 font-semibold text-sm">{r.ceu_hours}h</span>
                      <span className="text-slate-500 text-xs hidden sm:block">{r.completion_date ? format(new Date(r.completion_date), 'MMM d') : ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {userRecords.length === 0 && (
            <p className="text-slate-500 text-sm italic">No CEU records logged yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminCEUOverview() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all, lacking, expiring, expired, ok
  const now = new Date();

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list-admin'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: allCEURecords = [] } = useQuery({
    queryKey: ['all-ceu-records-admin'],
    queryFn: () => base44.entities.CEURecord.list()
  });

  const { data: allCertifications = [] } = useQuery({
    queryKey: ['all-certifications-admin'],
    queryFn: () => base44.entities.TrainingCertification.list()
  });

  // Department-wide stats
  const totalCEUHours = allCEURecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  const totalExpiredCerts = allCertifications.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now)).length;
  const totalExpiringSoon = allCertifications.filter(c => {
    if (!c.expiration_date) return false;
    const d = differenceInDays(new Date(c.expiration_date), now);
    return d >= 0 && d <= 60;
  }).length;

  const usersWithCEUs = new Set(allCEURecords.map(r => r.user_email)).size;

  // Per-user computed data for filtering
  const userStats = useMemo(() => {
    return allUsers.map(u => {
      const recs = allCEURecords.filter(r => r.user_email === u.email);
      const certs = allCertifications.filter(c => c.user_email === u.email);
      const totalHours = recs.reduce((s, r) => s + (r.ceu_hours || 0), 0);
      const expiredCerts = certs.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
      const expiringSoon = certs.filter(c => {
        if (!c.expiration_date) return false;
        const d = differenceInDays(new Date(c.expiration_date), now);
        return d >= 0 && d <= 60;
      });
      const hasTypeHours = typeFilter === 'all' || recs.some(r => r.training_type === typeFilter && r.ceu_hours > 0);
      return { user: u, recs, certs, totalHours, expiredCerts, expiringSoon, hasTypeHours };
    });
  }, [allUsers, allCEURecords, allCertifications, typeFilter]);

  const filteredUsers = useMemo(() => {
    return userStats.filter(({ user, totalHours, expiredCerts, expiringSoon, hasTypeHours }) => {
      // Search filter
      if (search) {
        const q = search.toLowerCase();
        if (!user.full_name?.toLowerCase().includes(q) && !user.email?.toLowerCase().includes(q)) return false;
      }
      // Type filter: only show users that have hours in that type
      if (typeFilter !== 'all' && !hasTypeHours) return false;
      // Status filter
      if (statusFilter === 'lacking' && totalHours >= MIN_HOURS_THRESHOLD) return false;
      if (statusFilter === 'expired' && expiredCerts.length === 0) return false;
      if (statusFilter === 'expiring' && expiringSoon.length === 0) return false;
      if (statusFilter === 'ok' && (totalHours < MIN_HOURS_THRESHOLD || expiredCerts.length > 0 || expiringSoon.length > 0)) return false;
      return true;
    });
  }, [userStats, search, typeFilter, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Department stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalCEUHours.toFixed(0)}</p>
              <p className="text-xs text-slate-400">Dept CEU Hours</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{usersWithCEUs}/{allUsers.length}</p>
              <p className="text-xs text-slate-400">Members w/ CEUs</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalExpiringSoon}</p>
              <p className="text-xs text-slate-400">Certs Expiring</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalExpiredCerts}</p>
              <p className="text-xs text-slate-400">Expired Certs</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Filters */}
      <GlassCard padding="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="bg-slate-800 border-slate-700 text-white pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white w-40">
              <SelectValue placeholder="CEU Type" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="all" className="text-white">All Types</SelectItem>
              {TRAINING_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="all" className="text-white">All Members</SelectItem>
              <SelectItem value="lacking" className="text-white">Lacking Hours (&lt;{MIN_HOURS_THRESHOLD}h)</SelectItem>
              <SelectItem value="expired" className="text-white">Has Expired Certs</SelectItem>
              <SelectItem value="expiring" className="text-white">Certs Expiring Soon</SelectItem>
              <SelectItem value="ok" className="text-white">All Good ✓</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-slate-500 mt-2">Showing {filteredUsers.length} of {allUsers.length} members</p>
      </GlassCard>

      {/* User rows */}
      <div className="space-y-2">
        {filteredUsers.length === 0 ? (
          <GlassCard padding="p-8">
            <p className="text-center text-slate-400">No members match the current filters.</p>
          </GlassCard>
        ) : (
          filteredUsers.map(({ user, recs, certs }) => (
            <UserCEURow
              key={user.id}
              user={user}
              ceuRecords={recs}
              certifications={certs}
            />
          ))
        )}
      </div>
    </div>
  );
}