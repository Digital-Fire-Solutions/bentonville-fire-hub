import React, { useState } from 'react';
import { useApparatusData } from '../hooks/useApparatusData';
import { Button } from '../ui/button';
import GlassCard from '../ui/GlassCard';
import ApparatusCheckForm from './ApparatusCheckForm';
import { ChevronRight, Wrench } from 'lucide-react';

export default function ApparatusCheckSelector({ currentUser }) {
  const { categories } = useApparatusData();
  const [selectedCategory, setSelectedCategory] = useState(null);

  const engineTruckCategories = categories
    .filter(c => (c.name === 'Engine' || c.name === 'Truck') && c.is_active)
    .sort((a, b) => a.name.localeCompare(b.name));

  if (selectedCategory) {
    return (
      <div className="space-y-4">
        <Button
          onClick={() => setSelectedCategory(null)}
          variant="outline"
          className="mb-2"
        >
          ← Back to Apparatus Selection
        </Button>
        <ApparatusCheckForm
          categoryId={selectedCategory.id}
          categoryName={selectedCategory.name}
          onComplete={() => setSelectedCategory(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <GlassCard className="p-6 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
        <div className="flex items-center gap-3">
          <Wrench className="w-8 h-8 text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Apparatus Checks</h2>
            <p className="text-slate-400 text-sm">Select an engine or truck to perform daily inspection</p>
          </div>
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 gap-4">
        {engineTruckCategories.map(category => (
          <GlassCard
            key={category.id}
            className="p-4 hover:bg-slate-800/50 transition-colors cursor-pointer border border-slate-700/50"
            onClick={() => setSelectedCategory(category)}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{category.name}</h3>
                <p className="text-sm text-slate-400">
                  {category.current_status || 'In Service'}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400" />
            </div>
          </GlassCard>
        ))}
      </div>

      {engineTruckCategories.length === 0 && (
        <GlassCard className="p-6 text-center text-slate-400">
          <p>No engines or trucks configured yet.</p>
        </GlassCard>
      )}
    </div>
  );
}