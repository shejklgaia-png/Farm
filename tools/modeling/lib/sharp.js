// sharpは通常の場所か、作業環境の共有フォルダから読む。
try{module.exports=require('sharp')}catch{
 try{module.exports=require('/opt/npm-tools/node_modules/sharp')}catch{throw Error('画像出力にはsharpが必要です: npm install --no-save sharp')}}
