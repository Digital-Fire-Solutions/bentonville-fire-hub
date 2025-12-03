import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pill, Stethoscope, Heart, Activity, Plus, Trash2, Save } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const PEDIATRIC_CATEGORIES = [
  { id: 'medications', label: 'Medications', icon: '💊', lucideIcon: Pill },
  { id: 'equipment', label: 'Equipment', icon: '🩺', lucideIcon: Stethoscope },
  { id: 'cardiac', label: 'Cardiac', icon: '❤️', lucideIcon: Heart },
  { id: 'vitals', label: 'Vitals', icon: '📊', lucideIcon: Activity },
];

const WEIGHT_COLORS = {
  'Preemie-2KG': { bg: 'bg-gray-500', header: 'bg-gray-700', text: 'text-white' },
  'NB-4KG': { bg: 'bg-gray-400', header: 'bg-gray-600', text: 'text-white' },
  '4MO-6KG': { bg: 'bg-pink-400', header: 'bg-pink-600', text: 'text-white' },
  '6MO-8KG': { bg: 'bg-red-500', header: 'bg-red-700', text: 'text-white' },
  '1YR-10KG': { bg: 'bg-purple-500', header: 'bg-purple-700', text: 'text-white' },
  '2YR-12KG': { bg: 'bg-yellow-400', header: 'bg-yellow-600', text: 'text-black' },
  '3YR-15KG': { bg: 'bg-white', header: 'bg-gray-300', text: 'text-black' },
  '4YR-17KG': { bg: 'bg-white', header: 'bg-gray-300', text: 'text-black' },
  '5YR-20KG': { bg: 'bg-blue-500', header: 'bg-blue-700', text: 'text-white' },
  '6YR-22KG': { bg: 'bg-blue-500', header: 'bg-blue-700', text: 'text-white' },
  '7YR-25KG': { bg: 'bg-orange-500', header: 'bg-orange-700', text: 'text-white' },
  '8YR-27KG': { bg: 'bg-orange-500', header: 'bg-orange-700', text: 'text-white' },
  '9YR-30KG': { bg: 'bg-green-500', header: 'bg-green-700', text: 'text-white' },
  '10YR-35KG': { bg: 'bg-green-500', header: 'bg-green-700', text: 'text-white' },
};

export default function PediatricReference() {
  const urlParams = new URLSearchParams(window.location.search);
  const weightCategory = urlParams.get('weight') || 'Preemie-2KG';
  
  const [selectedCategory, setSelectedCategory] = useState('medications');
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ columns: [], rows: [] });
  const [currentUser, setCurrentUser] = useState(null);
  
  const queryClient = useQueryClient();
  const colors = WEIGHT_COLORS[weightCategory] || WEIGHT_COLORS['Preemie-2KG'];

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: chartData, isLoading } = useQuery({
    queryKey: ['pediatric-chart', weightCategory, selectedCategory],
    queryFn: async () => {
      const charts = await base44.entities.PediatricChart.filter({
        weight_category: weightCategory,
        chart_type: selectedCategory
      });
      return charts[0] || null;
    }
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (chartData?.id) {
        return base44.entities.PediatricChart.update(chartData.id, data);
      } else {
        return base44.entities.PediatricChart.create({
          weight_category: weightCategory,
          chart_type: selectedCategory,
          ...data
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['pediatric-chart', weightCategory, selectedCategory]);
      setIsEditing(false);
    }
  });

  useEffect(() => {
    if (chartData) {
      setEditData({ columns: chartData.columns || [], rows: chartData.rows || [] });
    } else {
      setEditData({ columns: ['Column 1', 'Column 2'], rows: [['', '']] });
    }
  }, [chartData, selectedCategory]);

  const handleAddColumn = () => {
    setEditData(prev => ({
      columns: [...prev.columns, `Column ${prev.columns.length + 1}`],
      rows: prev.rows.map(row => [...row, ''])
    }));
  };

  const handleRemoveColumn = (index) => {
    if (editData.columns.length <= 1) return;
    setEditData(prev => ({
      columns: prev.columns.filter((_, i) => i !== index),
      rows: prev.rows.map(row => row.filter((_, i) => i !== index))
    }));
  };

  const handleAddRow = () => {
    setEditData(prev => ({
      ...prev,
      rows: [...prev.rows, Array(prev.columns.length).fill('')]
    }));
  };

  const handleRemoveRow = (index) => {
    if (editData.rows.length <= 1) return;
    setEditData(prev => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== index)
    }));
  };

  const handleColumnChange = (index, value) => {
    setEditData(prev => ({
      ...prev,
      columns: prev.columns.map((col, i) => i === index ? value : col)
    }));
  };

  const handleCellChange = (rowIndex, colIndex, value) => {
    setEditData(prev => ({
      ...prev,
      rows: prev.rows.map((row, ri) => 
        ri === rowIndex ? row.map((cell, ci) => ci === colIndex ? value : cell) : row
      )
    }));
  };

  const handleSave = () => {
    saveMutation.mutate(editData);
  };

  const displayData = isEditing ? editData : (chartData || { columns: [], rows: [] });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header with weight category color */}
      <div className={`${colors.bg} ${colors.text} border-b border-slate-700/50`}>
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={createPageUrl('EMSProtocols')}>
                <button className={`p-2 hover:bg-black/20 rounded-lg transition-colors`}>
                  <ArrowLeft className="w-6 h-6" />
                </button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{weightCategory}</h1>
                <p className="text-sm opacity-80">Pediatric Reference</p>
              </div>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                {isEditing ? (
                  <>
                    <Button
                      onClick={() => setIsEditing(false)}
                      variant="outline"
                      size="sm"
                      className="bg-white/20 border-white/30 hover:bg-white/30"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSave}
                      size="sm"
                      className="bg-white/20 border-white/30 hover:bg-white/30"
                      disabled={saveMutation.isLoading}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => setIsEditing(true)}
                    size="sm"
                    className="bg-white/20 border-white/30 hover:bg-white/30"
                  >
                    Edit Chart
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category Buttons */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {PEDIATRIC_CATEGORIES.map((cat) => (
            <motion.button
              key={cat.id}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setSelectedCategory(cat.id);
                setIsEditing(false);
              }}
              className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 font-semibold ${
                selectedCategory === cat.id
                  ? `${colors.bg} ${colors.text} border-transparent shadow-lg`
                  : 'bg-slate-800/50 text-white border-slate-700 hover:border-slate-600'
              }`}
            >
              <span className="text-xl">{cat.icon}</span>
              <span>{cat.label}</span>
            </motion.button>
          ))}
        </div>

        {/* Chart Table */}
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-slate-400">Loading...</div>
          ) : displayData.columns.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-slate-400 mb-4">No data yet for this category.</p>
              {isAdmin && (
                <Button onClick={() => setIsEditing(true)} className={`${colors.bg} ${colors.text}`}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Chart
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={`${colors.header} ${colors.text}`}>
                    {displayData.columns.map((col, index) => (
                      <th key={index} className="px-4 py-3 text-left font-semibold">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <Input
                              value={col}
                              onChange={(e) => handleColumnChange(index, e.target.value)}
                              className="bg-white/20 border-white/30 text-inherit placeholder:text-inherit/50 h-8"
                            />
                            {displayData.columns.length > 1 && (
                              <button
                                onClick={() => handleRemoveColumn(index)}
                                className="p-1 hover:bg-white/20 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ) : (
                          col
                        )}
                      </th>
                    ))}
                    {isEditing && (
                      <th className="px-4 py-3">
                        <button
                          onClick={handleAddColumn}
                          className="p-1 hover:bg-white/20 rounded"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {displayData.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-t border-slate-700">
                      {row.map((cell, colIndex) => (
                        <td key={colIndex} className="px-4 py-3 text-white">
                          {isEditing ? (
                            <Input
                              value={cell}
                              onChange={(e) => handleCellChange(rowIndex, colIndex, e.target.value)}
                              className="bg-slate-700 border-slate-600 text-white h-8"
                            />
                          ) : (
                            cell
                          )}
                        </td>
                      ))}
                      {isEditing && (
                        <td className="px-4 py-3">
                          {displayData.rows.length > 1 && (
                            <button
                              onClick={() => handleRemoveRow(rowIndex)}
                              className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {isEditing && (
                <div className="p-4 border-t border-slate-700">
                  <Button
                    onClick={handleAddRow}
                    variant="outline"
                    size="sm"
                    className="border-slate-600 text-slate-300 hover:bg-slate-700"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Row
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}