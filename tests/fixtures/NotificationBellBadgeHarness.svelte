<!-- Test harness: a NotificationBell at three unread counts (1, 51, 150). -->
<script>
  import NotificationBell from '../../components/NotificationBell.svelte';

  let { count = 5 } = $props();
</script>

<NotificationBell unreadCount={count} data-testid="bell" />
