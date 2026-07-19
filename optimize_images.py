#!/usr/bin/env python3
import os
from PIL import Image

def optimize_image(filepath):
    # Skip non-image files and very small favicon icons
    ext = os.path.splitext(filepath)[1].lower()
    if ext not in ['.jpg', '.jpeg', '.png', '.webp']:
        return
    
    # Skip logo favicons to avoid blurring small icons
    if 'favicon' in filepath or 'apple-touch' in filepath:
        return
        
    try:
        before_size = os.path.getsize(filepath)
        with Image.open(filepath) as img:
            original_format = img.format
            width, height = img.size
            
            # Skip if the image is already small in both size and dimensions
            if before_size < 100 * 1024 and width <= 1200 and height <= 1200:
                # Already small, skip
                return
                
            # Resize if dimensions are larger than 1600px
            max_size = 1600
            if width > max_size or height > max_size:
                if width > height:
                    new_width = max_size
                    new_height = int(height * (max_size / width))
                else:
                    new_height = max_size
                    new_width = int(width * (max_size / height))
                
                # Use Resampling.LANCZOS for resizing
                img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
                print(f"Resized {filepath}: {width}x{height} -> {new_width}x{new_height}")
            
            # Save based on format
            if original_format == 'JPEG' or ext in ['.jpg', '.jpeg']:
                img.save(filepath, format='JPEG', quality=82, optimize=True)
            elif original_format == 'PNG' or ext == '.png':
                # Convert RGBA to RGB if saving as JPEG, but since it's PNG we keep it PNG with optimization
                img.save(filepath, format='PNG', optimize=True)
            elif original_format == 'WEBP' or ext == '.webp':
                img.save(filepath, format='WEBP', quality=80)
                
        after_size = os.path.getsize(filepath)
        reduction = (before_size - after_size) / before_size * 100
        if reduction > 0:
            print(f"Optimized {filepath}: {before_size/1024:.1f} KB -> {after_size/1024:.1f} KB ({reduction:.1f}% reduction)")
        else:
            print(f"No size reduction for {filepath} (currently {before_size/1024:.1f} KB)")
            
    except Exception as e:
        print(f"Error optimizing {filepath}: {e}")

def main():
    image_dir = 'image'
    if not os.path.exists(image_dir):
        print(f"Directory '{image_dir}' does not exist.")
        return
        
    print("Starting image optimization...")
    for root, dirs, files in os.walk(image_dir):
        for file in files:
            filepath = os.path.join(root, file)
            optimize_image(filepath)
    print("Image optimization finished.")

if __name__ == '__main__':
    main()
