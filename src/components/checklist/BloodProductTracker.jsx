import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Droplet, AlertTriangle, Plus, CheckCircle, Thermometer } from 'lucide-react';
import { format, differenceInDays, addHours } from 'date-fns';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

export default function BloodProductTracker({ stations, currentUser }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const queryClient = useQueryClient();

  const [productForm, setProductForm] = useState({
    product_name: '',
    product_type: 'packed_rbc',
    station: '',
    unit_number: '',
    expiration_date: '',
    storage_temp: 36,
    barcode: ''
  });

  const { data: products = [] } = useQuery({
    queryKey: ['blood-products'],
    queryFn: () => base44.entities.BloodProduct.list('-last_check_date', 200),
    staleTime: 2 * 60 * 1000
  });

  const addProductMutation = useMutation({
    mutationFn: (data) => base44.entities.BloodProduct.create({
      ...data,
      check_interval_hours: 24,
      next_check_due: format(addHours(new Date(), 24), 'yyyy-MM-dd')
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['blood-products']);
      toast.success('Blood product added');
      setShowAddModal(false);
      setProductForm({
        product_name: '',
        product_type: 'packed_rbc',
        station: '',
        unit_number: '',
        expiration_date: '',
        storage_temp: 36,
        barcode: ''
      });
    }
  });

  const checkProductMutation = useMutation({
    mutationFn: ({ productId, temp }) => base44.entities.BloodProduct.update(productId, {
      last_check_date: new Date().toISOString(),
      next_check_due: format(addHours(new Date(), 24), 'yyyy-MM-dd'),
      storage_temp: temp
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['blood-products']);
      toast.success('Check logged');
    }
  });

  const activeProducts = products.filter(p => p.status === 'available');
  const criticalProducts = activeProducts.filter(p => {
    const daysToExpire = differenceInDays(new Date(p.expiration_date), new Date());
    const checkOverdue = p.next_check_due && new Date(p.next_check_due) < new Date();
    return daysToExpire <= 3 || checkOverdue;
  });

  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Droplet className="w-5 h-5 text-red-400" />
            Blood Products
          </h3>
          {criticalProducts.length > 0 && (
            <p className="text-xs text-amber-400 mt-1">{criticalProducts.length} require attention</p>
          )}
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowAddModal(true)} className="bg-gradient-to-r from-red-500 to-rose-600">
            <Plus className="w-4 h-4 mr-2" />
            Add Product
          </Button>
        )}
      </div>

      {activeProducts.length === 0 ? (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No blood products tracked</p>
        </GlassCard>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeProducts.map(product => {
            const station = stations.find(s => s.id === product.station);
            const daysToExpire = differenceInDays(new Date(product.expiration_date), new Date());
            const isExpiringSoon = daysToExpire <= 3;
            const checkOverdue = product.next_check_due && new Date(product.next_check_due) < new Date();
            const isCritical = isExpiringSoon || checkOverdue;
            
            return (
              <GlassCard key={product.id} className={`p-4 ${isCritical ? 'border-red-500/50 animate-pulse' : 'border-red-500/20'}`}>
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Droplet className="w-4 h-4 text-red-400" />
                        <h4 className="text-white font-semibold text-sm">{product.product_name}</h4>
                      </div>
                      <p className="text-xs text-slate-400 capitalize">{product.product_type.replace('_', ' ')}</p>
                      <p className="text-xs text-slate-500 mt-1">Unit: {product.unit_number}</p>
                    </div>
                    {isCritical && (
                      <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                    )}
                  </div>
                  
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Expires:</span>
                      <span className={isExpiringSoon ? 'text-red-400 font-medium' : 'text-slate-300'}>
                        {format(new Date(product.expiration_date), 'MMM d')} ({daysToExpire}d)
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Station:</span>
                      <span className="text-slate-300">{station?.name || 'Unknown'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Thermometer className="w-3 h-3" />
                        Temp:
                      </span>
                      <span className="text-slate-300">{product.storage_temp}°F</span>
                    </div>
                    {checkOverdue && (
                      <div className="text-xs text-red-400 font-medium">Check OVERDUE</div>
                    )}
                  </div>
                  
                  <Button 
                    size="sm" 
                    className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 h-8 text-xs"
                    onClick={() => {
                      const temp = prompt('Current storage temperature (°F):', product.storage_temp);
                      if (temp) {
                        checkProductMutation.mutate({
                          productId: product.id,
                          temp: parseFloat(temp)
                        });
                      }
                    }}
                  >
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Log Check
                  </Button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Add Blood Product</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Product Name</Label>
              <Input value={productForm.product_name} onChange={(e) => setProductForm({ ...productForm, product_name: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" placeholder="e.g., O Negative" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Type</Label>
                <Select value={productForm.product_type} onValueChange={(value) => setProductForm({ ...productForm, product_type: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="whole_blood">Whole Blood</SelectItem>
                    <SelectItem value="packed_rbc">Packed RBC</SelectItem>
                    <SelectItem value="plasma">Plasma</SelectItem>
                    <SelectItem value="platelets">Platelets</SelectItem>
                    <SelectItem value="cryoprecipitate">Cryoprecipitate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Station</Label>
                <Select value={productForm.station} onValueChange={(value) => setProductForm({ ...productForm, station: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-xs">Station {station.number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Unit Number</Label>
                <Input value={productForm.unit_number} onChange={(e) => setProductForm({ ...productForm, unit_number: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Barcode</Label>
                <Input value={productForm.barcode} onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Expiration Date</Label>
                <Input type="date" value={productForm.expiration_date} onChange={(e) => setProductForm({ ...productForm, expiration_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Storage Temp (°F)</Label>
                <Input type="number" value={productForm.storage_temp} onChange={(e) => setProductForm({ ...productForm, storage_temp: parseFloat(e.target.value) })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
            </div>
            <Button onClick={() => addProductMutation.mutate(productForm)} disabled={!productForm.product_name || !productForm.station || !productForm.expiration_date} className="w-full bg-gradient-to-r from-red-500 to-rose-600 h-9 text-xs">
              Add Product
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}