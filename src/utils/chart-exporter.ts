export function exportChart(containerId: string, format: "png" | "svg", filename: string) {
  if (typeof window === "undefined") return;

  const container = document.getElementById(containerId);
  if (!container) {
    console.error(`Chart container with ID "${containerId}" not found.`);
    alert(`Error: Chart container not found.`);
    return;
  }

  const svgElement = container.querySelector("svg");
  if (!svgElement) {
    console.error("No SVG element found inside the chart container.");
    alert("Error: No chart SVG graphics found to export.");
    return;
  }

  // 1. Serialize SVG to String
  const serializer = new XMLSerializer();
  let svgString = serializer.serializeToString(svgElement);

  // 2. Add namespace prefixes if missing (required for standalone SVG viewing)
  if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svgString = svgString.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!svgString.includes('xmlns:xlink="http://www.w3.org/1999/xlink"')) {
    svgString = svgString.replace(/^svg/, 'svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  if (format === "svg") {
    // Standalone XML SVG declaration
    const finalSvg = '<?xml version="1.0" standalone="no"?>\r\n' + svgString;
    
    // Create base64 Data URL
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(finalSvg);
    
    triggerDownload(url, `${filename}.svg`);
  } else if (format === "png") {
    // Get dimensions of container/svg
    const width = svgElement.getBoundingClientRect().width || 800;
    const height = svgElement.getBoundingClientRect().height || 400;

    // Load SVG string into a temporary HTML Image element
    const img = new Image();
    
    // Use blob to avoid encoding issues with large SVG strings
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(svgBlob);
    
    img.src = blobUrl;
    img.onload = () => {
      // Create a canvas
      const canvas = document.createElement("canvas");
      // Set device pixel ratio scale for higher resolution png (2x DPI)
      const scale = 2; 
      canvas.width = width * scale;
      canvas.height = height * scale;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        alert("Error: Canvas context could not be created.");
        URL.revokeObjectURL(blobUrl);
        return;
      }

      // Fill canvas background to match premium dark theme!
      // This ensures white text / neon markers are visible on default white image viewers.
      ctx.fillStyle = "#090d16";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Scale canvas context to draw high-res
      ctx.scale(scale, scale);

      // Draw the image
      ctx.drawImage(img, 0, 0, width, height);

      // Get PNG URL and download
      try {
        const pngUrl = canvas.toDataURL("image/png");
        triggerDownload(pngUrl, `${filename}.png`);
      } catch (err: any) {
        console.error("PNG conversion failed:", err);
        alert("Could not export to PNG. Standalone SVG export is recommended.");
      }

      // Cleanup blob url
      URL.revokeObjectURL(blobUrl);
    };

    img.onerror = (err) => {
      console.error("Image loading failed:", err);
      alert("Error: Failed to process chart image rasterization.");
      URL.revokeObjectURL(blobUrl);
    };
  }
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
