export const downloadReactPdf = async (documentNode, fileName) => {
  const { pdf } = await import('@react-pdf/renderer');
  const blob = await pdf(documentNode).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
