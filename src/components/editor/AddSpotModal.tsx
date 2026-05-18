import React, { useState, useEffect } from 'react';
import { ModalShell } from './ModalShell';
import { SpotFormFields } from './SpotFormFields';
import { useTripStore } from '../../stores/tripStore';
import { useUIStore } from '../../stores/uiStore';
import { Spot } from '../../types';

const EMPTY_SPOT: Partial<Spot> = {
  category: 'attraction',
  duration: 60,
  tags: [],
  photo: '',
};

export const AddSpotModal: React.FC = () => {
  const { activeModal, editingContext, closeModal, addToast } = useUIStore();
  const { addSpot } = useTripStore();
  const [formData, setFormData] = useState<Partial<Spot>>(EMPTY_SPOT);

  useEffect(() => {
    if (activeModal === 'add-spot') {
      setFormData({ ...EMPTY_SPOT });
    }
  }, [activeModal]);

  const handleSave = () => {
    if (!editingContext?.dayNumber) {
      addToast('找不到要新增到的日子，請重開行程後再試', 'error');
      return;
    }

    if (!formData.name?.trim()) {
      addToast('請輸入景點名稱', 'error');
      return;
    }
    if (!Number.isFinite(formData.lat) || !Number.isFinite(formData.lng)) {
      addToast('請先選擇地點或輸入經緯度', 'error');
      return;
    }

    addSpot(editingContext.dayNumber, formData as Omit<Spot, 'id' | 'order'>);
    addToast('景點已新增', 'success');
    closeModal();
  };

  const footer = (
    <div className="flex space-x-3">
      <button
        onClick={closeModal}
        className="flex-1 py-3 bg-white border border-milk-tea-200 text-milk-tea-500 rounded-2xl font-bold hover:bg-milk-tea-100 transition-colors"
      >
        取消
      </button>
      <button
        onClick={handleSave}
        className="flex-1 py-3 bg-milk-tea-500 text-white rounded-2xl font-bold shadow-lg shadow-milk-tea-200 hover:bg-milk-tea-600 transition-all active:scale-95"
      >
        💾 新增
      </button>
    </div>
  );

  return (
    <ModalShell
      isOpen={activeModal === 'add-spot'}
      onClose={closeModal}
      title="新增景點"
      footer={footer}
    >
      <SpotFormFields formData={formData} setFormData={setFormData} />
    </ModalShell>
  );
};
