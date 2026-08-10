import React from 'react';
import { useNavigate } from 'react-router-dom';
import AccountScreen from '@/components/emy/AccountScreen';
import { createPageUrl } from '@/utils';

export default function Profile() {
  const navigate = useNavigate();

  return (
    <AccountScreen
      isOpen
      asPage
      onClose={() => navigate(createPageUrl('Home'))}
      onChangePassword={() => {}}
    />
  );
}
