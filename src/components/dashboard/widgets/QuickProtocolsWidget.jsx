import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { BookOpen, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import GlassCard from '@/components/ui/GlassCard';

export default function QuickProtocolsWidget() {
  const protocols = [
    { name: 'EMS Protocols', icon: '🚑', color: 'from-blue-500 to-indigo-600', page: 'EMSProtocols' },
    { name: 'Fire SOGs', icon: '🚒', color: 'from-orange-500 to-red-600', page: 'FireSOGs' }
  ];

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-blue-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Quick Access</h3>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {protocols.map(protocol => (
          <Link key={protocol.page} to={createPageUrl(protocol.page)}>
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`bg-gradient-to-br ${protocol.color} rounded-lg p-3 text-center cursor-pointer group hover:shadow-lg transition-all`}
            >
              <div className="text-xl mb-1">{protocol.icon}</div>
              <p className="text-xs font-semibold text-white">{protocol.name}</p>
            </motion.div>
          </Link>
        ))}
      </div>
    </GlassCard>
  );
}