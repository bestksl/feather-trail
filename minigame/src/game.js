'use strict';
try {
  require('./field.js')(wx, require('./data.js'));
} catch (error) {
  console.error(error);
  wx.showModal({title:'旷野之翼未能启动',content:String(error.message||error).slice(0,140),showCancel:false});
}
