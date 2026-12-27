---
aliases:
  - 四元数与三维旋转
Author: Krasjet
---
这是Krasjet关于四元数与三维旋转的一篇教学文档，非常有阅读意义

# 复数
不难发现，复数乘法的结果其实也是一个矩阵和向量相乘的结果
$$\begin{aligned}z_1z_2 &= ac - bd + \\ & \quad(bc + ad)i \\ &= \begin{bmatrix} a & -b \\ b & a \end{bmatrix} \begin{bmatrix}c \\ d\end{bmatrix}\end{aligned}$$
而复数与其共轭复数相乘可以得到模长$z\overline{z} = |z|^{2} = a^2 + b^2$
然后对上述矩阵进行一些变形可以得到
$$\begin{aligned} \begin{bmatrix} a & -b \\ b & a \end{bmatrix} &= ||z|| \begin{bmatrix}\cos(\theta) & -\sin(\theta) \\ \sin(\theta) & \cos(\theta) \end{bmatrix} \\ &= \begin{bmatrix} ||z|| & 0 \\ 0 & ||z|| \end{bmatrix} \begin{bmatrix}  \cos(\theta) & -\sin(\theta) \\ \sin(\theta) & \cos(\theta) \end{bmatrix} \end{aligned}$$
注意$\cos(\theta) = \frac{a}{\sqrt{a^2+b^2}},\sin(\theta)=\frac{b}{\sqrt{a^2+b^2}}$，其中$\theta = atan2(b,a)$

所以复数乘法实际上是旋转与缩放的复合
如果令$||z||=1$，那么在2D空间中一个向量旋转$\theta$°，就可以写成
$$\begin{aligned} \mathbf{v}\prime &= \begin{bmatrix}  \cos(\theta) & -\sin(\theta) \\ \sin(\theta) & \cos(\theta) \end{bmatrix}\mathbf{v} \\ &= (\cos(\theta) + i\sin(\theta))\mathbf{v}\end{aligned}$$

而由欧拉公式，$\cos(\theta) + i\sin(\theta) = e^{i\theta}$
又能得到$\mathbf{v}\prime = e^{i\theta}\mathbf{v}$
这些2D旋转公式其实都是等价的

如果我们有两个代表 2D 旋转的单位复数
$𝑧1 = cos(θ) + 𝑖 sin(θ)，𝑧2 = cos(𝜙) + 𝑖 sin(𝜙)$
将二者复合又可以得到$𝑧_{net} =cos(θ + 𝜙) + 𝑖 sin(θ + 𝜙)$
所以对两个2D旋转进行复合之后仍然是一个旋转，旋转角是两个旋转角之和

# 三维空间中的旋转
![[HydraLib/Archive Resource/Incremental Notes/quaternion/3DRotate1.png| 250]]
将$\mathbf{v}$分解成垂直和平行旋转轴的两个分量，可以得到$\mathbf{v} = \mathbf{v}_{||} + \mathbf{v}_{\perp}$
其中$\mathbf{v}_{||} = proj_{\mathbf{u}}(\mathbf{v}) = (\mathbf{u} \cdot \mathbf{v})\mathbf{u}$

由于$\mathbf{v}_{||}\prime = \mathbf{v}_{||}$
所以我们可以将三维空间中的旋转转化为二维平面的旋转
但我们只有一个向量，用来表示一个旋转是不够的，所以构造一个同时正交于$\mathbf{u}$和$\mathbf{v}_{\perp}$的向量$\mathbf{w}$，易得$\mathbf{w} = \mathbf{u} \times \mathbf{v}_{\perp}$，并且$||\mathbf{w}|| = ||\mathbf{v}_{\perp}||$

![[HydraLib/Archive Resource/Incremental Notes/quaternion/3DRotate2.png| 200]]
使用一点三角学的知识可得
$$\begin{aligned} \mathbf{v}_{\perp}\prime &= \mathbf{v}_{v}\prime \, + \, \mathbf{v}_{w}\prime \\ &= \cos(\theta)\mathbf{v}_{\perp} + \sin(\theta)(\mathbf{u} \times \mathbf{v}_{\perp})\end{aligned} $$
结合叉乘的分配律和一些前面算好的分量，最终得到一般形式的3D旋转公式(向量型，也叫做*Rodrigues' Rotation Formula*)
$$\begin{aligned}
\mathbf{v}\prime &= \mathbf{v}_{||}\prime \, + \, \mathbf{v}_{\perp}\prime \\
&= \mathbf{v}_{||} + \cos(\theta)\mathbf{v}_{\perp} + \sin(\theta)(\mathbf{u} \times \mathbf{v}_{\perp}) \\
&= (\mathbf{u} \cdot \mathbf{v})\mathbf{u} + \cos(\theta)(\mathbf{v} - (\mathbf{u} \cdot \mathbf{v})\mathbf{u}) + \sin(\theta)(\mathbf{u} \times \mathbf{v}) \\
&= \cos(\theta)\mathbf{v} \, + \, (1 - \cos(\theta))(\mathbf{u} \cdot \mathbf{v})\mathbf{u} \, + \,  \sin(\theta)(\mathbf{u} \times \mathbf{v})
\end{aligned}$$
### ==3D旋转公式(向量型)==
3D空间中任意一个$\mathbf{v}$沿着单位向量$\mathbf{u}$旋转$\theta$角度后的$\mathbf{v}\prime$为：
$$\mathbf{v}\prime =  \cos(\theta)\mathbf{v} \, + \, (1 - \cos(\theta))(\mathbf{u} \cdot \mathbf{v})\mathbf{u} \, + \,  \sin(\theta)(\mathbf{u} \times \mathbf{v})$$

# 四元数
四元数有三个虚部，所有的四元数都可以写成
$$q = a + bi + cj + dk, \qquad (a,b,c,d \in \mathbb{R})$$
其中$i^2 = j^2 = k^2 = ijk = -1$
四元数与复数类似，也是对于基$\{1,i,j,k\}$的线性组合，所以
$$q = \begin{bmatrix} a \\ b \\ c \\ d \end{bmatrix}$$
也经常将四元数的实部与虚部分开，并用一个三维向量表示虚部，将它表示为标量和向量的有序对形式
$$q = [s,\mathbf{v}]. \qquad (\mathbf{v} = \begin{bmatrix}x \\ y \\ z \end{bmatrix},s,x,y,z \in \mathbb{R})$$

运算上，加、减、标量乘和复数类似
但是，四元数乘法比较特殊，不遵守交换律，因此有左乘和右乘的区别
类似叉乘，我们发现$ij=k,jk=i,ik=-j$
因此对于$q_1 = a+bi+cj+dk,q_2=e+fi+gj+hk$，有
$$\begin{aligned}
q_1q_2 = &(ae-bf-cg-dh) + \\
&(be+af-dg+ch)i +\\
&(ce+df+ag-bh)j +\\
&(de-cf+bg+ah)k \\
=& \begin{bmatrix}
a & -b & -c & -d \\
b & a & -d & c \\
c & d & a & -b \\
d & -c & b & a
 \end{bmatrix}
 \begin{bmatrix}
 e \\ f \\g \\ h
 \end{bmatrix}
\end{aligned}$$
如果稍微敏锐一点，也许能发现一些规律：
我们再次观察
$$\begin{aligned}q_1q_2 = &(ae-(bf+cg+dh)) + \\
&(be+af+ch-dg)i +\\
&(ce+ag-(bh-df)j +\\
&(de+ah+bg-cf)k \\ 
\end{aligned}
$$
如果令$\mathbf{v} = \begin{bmatrix}b \\ c \\ d \end{bmatrix},\mathbf{u} = \begin{bmatrix} f \\ g \\ h \end{bmatrix}$，那么
$\mathbf{v} \cdot \mathbf{u} = bf + cg +dh$
$\mathbf{v} \times \mathbf{u} = (ch - dg)i - (bh - df)j +(bg-cf)k$

### ==Graßmann 积==
那么这里就非常清楚了，
对于任意四元数$q_1=[s,\mathbf{v}],q_2=[t,\mathbf{u}]$，$q_1q_2$的结果是
$$q_1q_2=[st-\mathbf{v}\cdot \mathbf{u},s\mathbf{u}+t\mathbf{v}+\mathbf{v}\times \mathbf{u}]$$
这就是Graßmann 积

**纯四元数**：
如果一个四元数可以写成$v=[0,\mathbf{v}]$
纯四元数有一个重要特性，如果有两个纯四元数$v=[0,\mathbf{v}],u=[0,\mathbf{u}]$，那么$$\begin{aligned}
vu &= [0-\mathbf{v}\cdot \mathbf{u},0 + \mathbf{v} \times \mathbf{u}] \\
&= [-\mathbf{v} \cdot \mathbf{u},\mathbf{v} \times \mathbf{u}]
\end{aligned}$$
**逆与共轭**：
一个四元数的共轭为$q^{*}=a-bi-cj-dk$，所以
$$\begin{aligned}qq^{*}&=[s,\mathbf{v}]\cdot [s,-\mathbf{v}] \\ 
&= [s^2 - \mathbf{v} \cdot(-\mathbf{v}),s(-\mathbf{v})+s\mathbf{v}+\mathbf{v}\times (-\mathbf{v})] \\ 
&=[s^2+\mathbf{v}\cdot \mathbf{v},0]\end{aligned}$$
可以看到最终结果是一个实数$s^2+x^2+y^2+z^2 = ||q||^2$
由于$(q^*)^*=q$，所以$qq^*=q^*q$
结合($qq^{-1}=1)$可得
$$q^{-1}=\frac{q^*}{||q||^2}$$

# 四元数与3D旋转
将向量$\mathbf{v}$、旋转轴$\mathbf{u}$构造为纯四元数$v=[0,\mathbf{v}],u=[0,\mathbf{u}]$
则$uv_{\perp}=[-\mathbf{u}\cdot \mathbf{v_{\perp}},\mathbf{u} \times \mathbf{v_{\perp}}]$
且$\mathbf{v_{\perp}}$正交于$\mathbf{u}$，则$uv_{\perp}=[0,\mathbf{u} \times \mathbf{v_{\perp}}]$
根据之前证明的$\mathbf{v}\prime =  \cos(\theta)\mathbf{v} \, + \, (1 - \cos(\theta))(\mathbf{u} \cdot \mathbf{v})\mathbf{u} \, + \,  \sin(\theta)(\mathbf{u} \times \mathbf{v})$
可以知道$v_{\perp}\prime = (\cos(\theta) + \sin(\theta)u)v_{\perp}$
如果旋转轴的坐标为$\begin{bmatrix}u_x \\ u_y \\ u_z \end{bmatrix}$，旋转角为$\theta$，那么可以构造一个四元数
$$\begin{aligned}q &= [\cos(\theta),\sin(\theta)\mathbf{u}]
\\ &=\cos(\theta) + \sin(\theta)u_xi+\sin(\theta)u_yj+\sin(\theta)u_zk \end{aligned}$$
使得$v_{\perp}\prime = qv_{\perp}$，并且$||q||=\sin^2(\theta)+\cos^2(\theta)=1$
而$v_{||}\prime = v_{||}$
则有$v\prime=v_{||}+qv_{\perp}$

进一步化简前，看几个==引理==：
`Lemma 1`：
如果$q=[\cos(\theta),\sin(\theta)\mathbf{u}]$，且$\mathbf{u}$为单位向量，那么$q^2=qq=[\cos(2\theta),\sin(2\theta)\mathbf{u}]$
`Lemma 2`：
假设纯四元数$v_{||}=[0,\mathbf{v_{||}}]$，而$q=[\alpha,\beta\mathbf{u}]$，且$\mathbf{u}$为单位向量，$\alpha,\beta \in \mathbb{R}$.在这种条件下，如果$\mathbf{v_{||}}$平行于$\mathbf{u}$，那么$qv_{||}=v_{||}q$
`Lemma 3`：
假设纯四元数$v_{\perp}=[0,v_{\perp}]$，而$q=[\alpha,\beta\mathbf{u}]$，且$\mathbf{u}$为单位向量，$\alpha,\beta \in \mathbb{R}$.在这种条件下，如果$\mathbf{v_{\perp}}$正交于$\mathbf{u}$，那么$qv_{\perp}=v_{\perp}q^{*}$

(以上的引理证明均由Graßmann 积得来)

那么可以对上式进行变形了：
$$\begin{aligned}
v\prime &=v_{||}+qv_{\perp} \\
&= pp^{-1}v_{||}+ppv_{\perp} \qquad\qquad (令q=p^2，即p=[\cos(\frac{1}{2}\theta),\sin(\frac{1}{2}\theta)\mathbf{u}]) \\ 
&= pp^{*}v_{||}+ppv_{\perp} \;\,\,\qquad\qquad (||p||=1,则p^{-1}=p^{*})  \\
&=pv_{||}p^{*}+pv_{\perp}p^{*} \\
&=p(v_{||}+v_{\perp})p^{*} \\
&=pvp^{*}
\end{aligned}$$
是不是和相似矩阵很像？

### ==3D旋转公式(四元数形)==
3D空间中任意一个$\mathbf{v}$沿着单位向量$\mathbf{u}$旋转$\theta$角度后的$\mathbf{v}\prime$可以使用四元数乘法来获得，令$v=[0,\mathbf{v}],q=[\cos(\frac{1}{2}\theta),\sin(\frac{1}{2}\theta)\mathbf{u}]$，那么：
$$v\prime=qvq^{*}=qvq^{-1}$$
这个公式和罗德里格斯旋转公式是等价的
不难算出(要用到$\mathbf{a}\times(\mathbf{b} \times \mathbf{c})=(\mathbf{a}\cdot \mathbf{c})\mathbf{b} - (\mathbf{a} \cdot \mathbf{b})\mathbf{c}$这个公式)
$$qvq^{*}=[0,\cos(\theta)\mathbf{v}+(1-\cos(\theta))(\mathbf{u} \cdot \mathbf{v})\mathbf{u}+\sin(\theta)(\mathbf{u}\times \mathbf{v})]$$

相反地，如果有四元数$q=[a,\mathbf{b}]$
旋转角度为$\frac{\theta}{2}=cos^{-1}(a)$，旋转轴为$\mathbf{u}=\frac{\mathbf{b}}{\sin(\cos^{-1}(a))}$


