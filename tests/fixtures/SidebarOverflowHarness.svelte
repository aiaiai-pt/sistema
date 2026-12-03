<!-- Test harness: a Sidebar whose nav holds more sections and items than fit. -->
<script>
  import Sidebar from '../../components/Sidebar.svelte';
  import SidebarItem from '../../components/SidebarItem.svelte';
  import SidebarSection from '../../components/SidebarSection.svelte';

  const sections = [
    { title: 'WORKSPACE', items: ['Dashboard', 'Occurrences', 'Places', 'Cases'] },
    { title: 'ADMIN', items: ['Applications', 'Groups', 'Action proposals'] },
  ];
</script>

<Sidebar>
  {#each sections as section (section.title)}
    <SidebarSection title={section.title} data-testid="section" />
    {#each section.items as item (item)}
      <SidebarItem href={`/${item}`} data-testid="item">{item}</SidebarItem>
    {/each}
  {/each}
</Sidebar>
