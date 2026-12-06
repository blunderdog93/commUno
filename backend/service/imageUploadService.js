// import cloudinary from "../config/r2Config.js";

// function uploadImage(imageBuffer) {
//   return new Promise((resolve, reject) => {
//     const stream = cloudinary.uploader.upload_stream((error, result) => {
//       if (error) return reject(error);

//       resolve({
//         secure_url: result.secure_url,
//         public_id: result.public_id,
//       });
//     });

//     stream.end(imageBuffer);
//   });
// }
// export { uploadImage };
