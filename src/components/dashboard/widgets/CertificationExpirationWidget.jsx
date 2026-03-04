import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Award, AlertTriangle, CheckCircle } from 'lucide-react';
import { format, differenceInDays, isAfter, isBefore } from 'date-fns';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import GlassCard from '@/components/ui/GlassCard';

export default function CertificationExpirationWidget({ currentUser }) {
  const { data: certifications = [] } = useQuery({
    queryKey: ['certifications-widget', currentUser?.email],
    queryFn: () => base44.entities.TrainingCertification.filter({ user_email: currentUser.email }),
    enabled: !!currentUser?.email
  });

  const now = new Date();
  const expiringSoon = certifications.filter(c => {
    if (!c.expiration_date) return false;
    const exp = new Date(c.expiration_date);
    return isAfter(exp, now) && differenceInDays(exp, now) <= 60;
  }).slice(0, 3);

  const expired = certifications.filter(c => 
    c.expiration_date && isBefore(new Date(c.expiration_date), now)
  );

  return (
    <Link to={createPageUrl('Training')} className="block h-full">
      <GlassCard padding="p-5" className="h-full hover:border-amber-500/40 transition-all cursor-pointer">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <Award className="w-4 h-4 text-amber-400" />
            </div>
            <h3 className="font-semibold text-white text-sm">Certification Status</h3>
          </div>
        </div>

        <div className="space-y-2">
          {expired.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3 h-3 text-red-400 flex-shrink-0" />
                <span className="text-[10px] text-red-300 font-medium">{expired.length} Expired</span>
              </div>
            </div>
          )}
          
          {expiringSoon.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3 h-3 text-amber-400 flex-shrink-0" />
                <span className="text-[10px] text-amber-300 font-medium">{expiringSoon.length} Expiring Soon</span>
              </div>
              <div className="mt-1 ml-5 space-y-1">
                {expiringSoon.map(c => (
                  <div key={c.id} className="text-[9px] text-amber-200/70">
                    {c.certification_name}: {differenceInDays(new Date(c.expiration_date), now)}d left
                  </div>
                ))}
              </div>
            </div>
          )}

          {expired.length === 0 && expiringSoon.length === 0 && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-2 flex items-center gap-2">
              <CheckCircle className="w-3 h-3 text-emerald-400 flex-shrink-0" />
              <span className="text-[10px] text-emerald-300">All certifications current</span>
            </div>
          )}
        </div>

        <div className="mt-3 text-[10px] text-slate-400">
          {certifications.length} total certification{certifications.length !== 1 ? 's' : ''}
        </div>
      </GlassCard>
    </Link>
  );
}