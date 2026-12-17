// Procedural 3D Gaussian canopy, Three.js r160. Each splat has a local-space
// center, six independent entries of its covariance, and linear RGBA.
const CanopySplats = (() => {
  const vertexShader = /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 center3;
    attribute vec3 diagonal;
    attribute vec3 crossTerms;
    attribute vec4 foliage;
    uniform vec2 pixelVariance;
    varying vec2 localSigma;
    varying vec4 tint;

    // Signed clip-plane distance against the ellipsoid's support radius.
    // Do this in 3D: near the eye plane, even a crown tens of metres off to
    // the side would otherwise generate a screen-filling perspective Jacobian.
    bool outsidePlane(float d, vec3 normal, mat3 cov) {
      return d < 0.0 && d*d > 7.29 * dot(normal, cov * normal);
    }

    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(center3, 1.0);
      vec4 clip = projectionMatrix * mvPosition;
      if (clip.w <= 0.0 || abs(clip.z) > clip.w) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
      // Differentiate (clip.xy / clip.w) at the 3D mean. Rows of J include
      // camera rotation, object scale and perspective foreshortening.
      mat4 m = projectionMatrix * modelViewMatrix;
      vec3 rw = vec3(m[0].w, m[1].w, m[2].w);
      vec3 rx = vec3(m[0].x, m[1].x, m[2].x);
      vec3 ry = vec3(m[0].y, m[1].y, m[2].y);
      mat3 C = mat3(diagonal.x, crossTerms.x, crossTerms.y,
                    crossTerms.x, diagonal.y, crossTerms.z,
                    crossTerms.y, crossTerms.z, diagonal.z);
      float depthVariance = max(dot(rw, C * rw), 0.0);
      if (clip.w * clip.w <= 7.29 * depthVariance ||
          outsidePlane(clip.w + clip.x, rw + rx, C) ||
          outsidePlane(clip.w - clip.x, rw - rx, C) ||
          outsidePlane(clip.w + clip.y, rw + ry, C) ||
          outsidePlane(clip.w - clip.y, rw - ry, C)) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
      vec3 jx = (rx - rw * (clip.x / clip.w)) / clip.w;
      vec3 jy = (ry - rw * (clip.y / clip.w)) / clip.w;
      // 2D covariance J C J^T, convolved with a subpixel reconstruction filter.
      vec3 cx = C * jx;
      float xx = dot(jx,cx), xy = dot(jy,cx), yy = dot(jy,C*jy);
      float det0 = max(xx * yy - xy * xy, 0.0);
      xx += pixelVariance.x;
      yy += pixelVariance.y;
      tint = foliage;
      tint.a *= 1.0 - smoothstep(0.20, 0.37, sqrt(depthVariance) / clip.w);
      tint.a *= sqrt(clamp(det0 / max(xx * yy - xy * xy, 1.e-24), 0.0, 1.0));

      // A Cholesky factor maps the unit disk to the projected ellipse.
      float sx = sqrt(max(xx, 1.e-12));
      float shear = xy / sx;
      float sy = sqrt(max(yy - shear * shear, 1.e-12));
      localSigma = position.xy * 2.7;
      clip.xy += clip.w * vec2(sx * localSigma.x, shear * localSigma.x + sy * localSigma.y);
      gl_Position = clip;
      #include <logdepthbuf_vertex>
      #include <fog_vertex>
    }
  `;
  const fragmentShader = /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    varying vec2 localSigma;
    varying vec4 tint;

    void main() {
      float d2 = dot(localSigma, localSigma);
      if (d2 >= 7.29) discard;
      // Truncate smoothly at 2.7 sigma, keeping peak opacity unchanged.
      float alpha = tint.a * (exp(-0.5 * d2) - 0.02612141) * 1.026822;
      if (alpha < 0.00392) discard;
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(tint.rgb, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
  `;

  function build(THREE, clusters, seed = 1) {
    let state = seed >>> 0;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const per = Math.max(1, Math.min(40, Math.round(15000 / Math.max(1, clusters.length))));
    const count = clusters.length * per, stride = 13;
    const source = new Float32Array(count * stride);
    let k = 0;
    for (const {x,y,z,rx,ry,rz,color} of clusters) {
      for (let i = 0; i < per; i++) {
        // A broad, dark interior and a shell of smaller leaf clusters.
        const radius = i ? .91 * Math.cbrt(random()) : 0;
        const v = 2 * random() - 1, h = Math.sqrt(1 - v*v);
        const phi = 2 * Math.PI * random();
        const dx = radius * h * Math.cos(phi), dy = radius * v, dz = radius * h * Math.sin(phi);
        source[k++] = x + rx * dx;
        source[k++] = y + ry * dy;
        source[k++] = z + rz * dz;
        // Local ellipsoid orientation: random yaw and pitch. Store D R S² Rᵀ D
        // where D rescales from the normalized canopy to its world radii.
        const yaw = random() * Math.PI * 2, pitch = (random() - .5) * 1.7;
        const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        const size = i ? (.155 + random() * .11) * Math.sqrt(30 / per) : .49;
        const a = (size * 1.17)**2, b = (size * (i ? .69 : .92))**2, d = (size * .94)**2;
        const u = a*cp*cp + b*sp*sp, w = a*sp*sp + b*cp*cp, r = (a-b)*cp*sp;
        source[k++] = rx*rx * (u*c*c + d*s*s);
        source[k++] = ry*ry * w;
        source[k++] = rz*rz * (u*s*s + d*c*c);
        source[k++] = rx*ry * c*r;
        source[k++] = rx*rz * c*s*(u-d);
        source[k++] = ry*rz * s*r;
        const light = i ? .90 + dy * .43 - dx * .13 + (random() - .5) * .46 : .52;
        source[k++] = color.r * light * (.99 + dy * .12);
        source[k++] = color.g * light;
        source[k++] = color.b * light * (1 - dy * .15);
        source[k++] = i ? .69 + random() * .23 : .97;
      }
    }

    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    geometry.setIndex([0,1,2, 0,2,3]);
    geometry.instanceCount = count;
    const sorted = source.slice();
    const buffer = new THREE.InstancedInterleavedBuffer(sorted, stride).setUsage(THREE.DynamicDrawUsage);
    for (const [name, size, offset] of [['center3',3,0],['diagonal',3,3],['crossTerms',3,6],['foliage',4,9]]) {
      geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, offset));
    }
    const pixelVariance = new THREE.Vector2();
    const material = new THREE.ShaderMaterial({
      uniforms: {...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), pixelVariance:{value:pixelVariance}},
      vertexShader, fragmentShader, fog:true, transparent:true, depthTest:true, depthWrite:false
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'CanopySplats';
    mesh.frustumCulled = false; // Instanced centers are not the quad's bounding sphere.
    const viewport = new THREE.Vector4();
    mesh.onBeforeRender = renderer => {
      renderer.getCurrentViewport(viewport);
      pixelVariance.set((.85 / Math.max(1,viewport.z))**2, (.85 / Math.max(1,viewport.w))**2);
    };

    const mv = new THREE.Matrix4();
    const keys = new Uint32Array(count), zFloat = new Float32Array(keys.buffer);
    const bins = new Uint32Array(2048);
    let order = new Uint32Array(count), scratch = new Uint32Array(count);
    let lastX = NaN, lastY = NaN, lastZ = NaN;
    function update(camera) {
      if (!mesh.visible || !count) return;
      camera.updateWorldMatrix(true,false);
      mesh.updateWorldMatrix(true,false);
      const m = mv.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
      const x = m[2], y = m[6], z = m[10];
      // Translation adds a constant to all depths. Zoom also preserves order.
      if (x===lastX && y===lastY && z===lastZ) return;
      lastX=x; lastY=y; lastZ=z;
      for (let i=0, j=0; i<count; i++, j+=stride) {
        order[i] = i;
        zFloat[i] = source[j]*x + source[j+1]*y + source[j+2]*z;
        // Ascending camera-space Z is far-to-near. Convert IEEE floats to
        // monotonic unsigned keys, including values on either side of zero.
        const bits = keys[i];
        keys[i] = bits & 0x80000000 ? ~bits : bits ^ 0x80000000;
      }
      // Stable radix sort with three 11-bit passes. No per-frame arrays or closures.
      for (let shift=0; shift<32; shift+=11) {
        bins.fill(0);
        for (let i=0; i<count; i++) bins[(keys[order[i]] >>> shift) & 2047]++;
        for (let i=0, n=0; i<bins.length; i++) {
          const total = bins[i]; bins[i] = n; n += total;
        }
        for (let i=0; i<count; i++) {
          const index = order[i];
          scratch[bins[(keys[index] >>> shift) & 2047]++] = index;
        }
        const temp = order; order = scratch; scratch = temp;
      }
      for (let i=0, dst=0; i<count; i++) {
        const src = order[i] * stride;
        for (let j=0; j<stride; j++) sorted[dst++] = source[src+j];
      }
      buffer.needsUpdate = true;
    }
    return {mesh,update,count};
  }
  return {build};
})();
