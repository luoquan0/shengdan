// 导入的照片只在当前页面使用，不写入浏览器数据库。
const uploads = [];
let nextId = 0;

export function addUploadedFiles(fileList) {
  const added = Array.from(fileList).filter(file => file.type.startsWith('image/')).map(file => ({
    id: `up-${nextId++}`,
    title: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || '回忆',
    url: URL.createObjectURL(file),
    source: 'upload',
  }));
  uploads.push(...added);
  return added;
}

export function clearUploadedPhotos() {
  uploads.forEach(photo => URL.revokeObjectURL(photo.url));
  uploads.length = 0;
}

// 优先读取启动脚本自动生成的 ./photos/manifest.json；完全没有也不报错，兼容任何开源空仓库
export async function loadFolderPhotos() {
  try {
    const res = await fetch(`./photos/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const arr = await res.json();
    if (!Array.isArray(arr)) return [];
    return arr.map((filename, idx) => ({
      id: `folder-${filename}`,
      title: `回忆 #${idx + 1}`,
      url: `./photos/${encodeURIComponent(filename)}`,
      source: 'folder',
    }));
  } catch {
    return [];
  }
}

export async function loadAllPhotos() {
  const folderList = await loadFolderPhotos();
  return [...folderList, ...uploads].map((item, index) => ({ ...item, index }));
}
