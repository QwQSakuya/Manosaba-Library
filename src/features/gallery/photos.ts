export default import.meta.glob<string>('../../../assets/cg/**/*.webp', {
  eager: true, query: '?url&no-inline', import: 'default',
});
