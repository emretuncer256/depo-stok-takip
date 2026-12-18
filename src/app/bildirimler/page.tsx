import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { NotificationSettingsWorkspace } from '@/components/notifications/NotificationSettingsWorkspace';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchNotificationSettings } from '@/lib/data';

async function NotificationSettingsData({ isManager }: { isManager: boolean }) {
  const settings = isManager ? await fetchNotificationSettings() : null;
  return (
    <NotificationSettingsWorkspace
      initialSettings={settings}
      isManager={isManager}
    />
  );
}

export default async function NotificationsPage() {
  const { profile } = await requireAuthenticatedUser();
  return (
    <AppShell profile={profile} subtitle="Bildirim Ayarları">
      <Suspense fallback={<WorkspaceLoading label="Bildirim ayarları yükleniyor" compact />}>
        <NotificationSettingsData isManager={profile.role === 'manager'} />
      </Suspense>
    </AppShell>
  );
}
