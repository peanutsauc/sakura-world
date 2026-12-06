try { await import('./game.js'); }
catch(error) {
  document.getElementById('fatal').classList.remove('hidden');
  document.getElementById('fatalText').textContent='加载 3D 引擎失败。首次使用需要浏览器能连接 cdn.jsdelivr.net；也可在游戏目录运行 npm install，将 Three.js 安装到本地。错误：'+error.message;
  document.getElementById('reloadBtn').onclick=()=>location.reload();
}
