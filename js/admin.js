// Initialize Supabase
const SUPABASE_URL = "https://btgceenzfsvyyttntbkg.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0Z2NlZW56ZnN2eXl0dG50YmtnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTQ2ODAsImV4cCI6MjEwMDY5MDY4MH0.WWvpOZth7cY_S7UbW88BubtN5jKv42eVumTxo7jE49E";

var supabase = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

let loadedInquiries = [];
let loadedProducts = [];

document.addEventListener("DOMContentLoaded", async () => {
  const loginForm = document.getElementById("adminLoginForm");
  const loginScreen = document.getElementById("loginScreen");
  const dashboardScreen = document.getElementById("dashboardScreen");
  const logoutBtn = document.getElementById("logoutBtn");

  // Check existing session
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      showDashboard();
    }
  }

  // Handle Login
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("adminEmail").value;
      const password = document.getElementById("adminPassword").value;
      const loginBtn = document.getElementById("loginBtn");

      loginBtn.disabled = true;
      loginBtn.textContent = "Authenticating...";

      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: email,
          password: password,
        });

        if (error) throw error;

        Swal.fire({
          icon: "success",
          title: "Welcome Back!",
          text: "Logged in successfully as Admin.",
          timer: 1500,
          showConfirmButton: false,
        });

        showDashboard();
      } catch (err) {
        Swal.fire({
          icon: "error",
          title: "Authentication Failed",
          text: err.message,
          confirmButtonColor: "#0a4b7c",
        });
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
      }
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      Swal.fire({
        title: "Logout Confirmation",
        text: "Are you sure you want to log out?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#64748b",
        confirmButtonText: "Yes, Logout",
      }).then(async (result) => {
        if (result.isConfirmed) {
          if (supabase) await supabase.auth.signOut();
          dashboardScreen.style.display = "none";
          loginScreen.style.display = "flex";

          Swal.fire({
            icon: "success",
            title: "Logged Out",
            timer: 1500,
            showConfirmButton: false,
          });
        }
      });
    });
  }
});

// Display Dashboard
async function showDashboard() {
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("dashboardScreen").style.display = "block";

  await loadInquiriesAndCustomers();
  await loadProducts();
}

/* ==========================================
   INQUIRIES & CUSTOMERS LOGIC
========================================== */
async function loadInquiriesAndCustomers() {
  try {
    const { data: inquiries, error } = await supabase
      .from("inquiries")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    loadedInquiries = inquiries || [];

    document.getElementById("statInquiries").textContent =
      loadedInquiries.length;

    const inquiriesTable = document.getElementById("inquiriesTableBody");
    const customersTable = document.getElementById("customersTableBody");

    if (!loadedInquiries || loadedInquiries.length === 0) {
      inquiriesTable.innerHTML = `<tr><td colspan="7" style="text-align:center;">No inquiries submitted yet.</td></tr>`;
      customersTable.innerHTML = `<tr><td colspan="4" style="text-align:center;">No customers found.</td></tr>`;
      return;
    }

    // Populate Inquiries Table
    inquiriesTable.innerHTML = loadedInquiries
      .map((item) => {
        const date = item.created_at
          ? new Date(item.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "N/A";
        const productName =
          item.product_name || item.product || "Unknown Product";
        const customerName = item.customer_name || item.name || "N/A";
        const contact = item.customer_contact || item.contact || "N/A";
        const email = item.customer_email || item.email || "N/A";
        const facebook = item.customer_facebook || item.facebook || null;

        const fbLink = facebook
          ? `<a href="${facebook.startsWith("http") ? facebook : "https://" + facebook}" target="_blank" style="color:var(--primary-light);">View Profile</a>`
          : "-";

        return `
        <tr>
          <td>${date}</td>
          <td><strong>${productName}</strong></td>
          <td>${customerName}</td>
          <td>${contact}</td>
          <td>${email}</td>
          <td>${fbLink}</td>
          <td>
            <button onclick="editInquiry(${item.id})" style="background:var(--primary-light); color:#fff; border:none; padding:0.4rem 0.8rem; border-radius:6px; cursor:pointer; margin-right:0.3rem;" title="Edit">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button onclick="deleteInquiry(${item.id})" style="background:#ef4444; color:#fff; border:none; padding:0.4rem 0.8rem; border-radius:6px; cursor:pointer;" title="Delete">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>`;
      })
      .join("");

    // Customers directory logic
    const uniqueCustomers = [];
    const seenIdentifiers = new Set();

    loadedInquiries.forEach((item) => {
      const name = item.customer_name || item.name || "N/A";
      const email = item.customer_email || item.email || "N/A";
      const contact = item.customer_contact || item.contact || "N/A";
      const facebook = item.customer_facebook || item.facebook || null;
      const identifier = email !== "N/A" ? email : name;

      if (!seenIdentifiers.has(identifier)) {
        seenIdentifiers.add(identifier);
        uniqueCustomers.push({ name, email, contact, facebook });
      }
    });

    document.getElementById("statCustomers").textContent =
      uniqueCustomers.length;

    customersTable.innerHTML = uniqueCustomers
      .map(
        (cust) => `
      <tr>
        <td><strong>${cust.name}</strong></td>
        <td>${cust.email}</td>
        <td>${cust.contact}</td>
        <td>${cust.facebook ? `<a href="${cust.facebook.startsWith("http") ? cust.facebook : "https://" + cust.facebook}" target="_blank" style="color:var(--primary-light);">View Profile</a>` : "-"}</td>
      </tr>`,
      )
      .join("");
  } catch (err) {
    console.error("Error fetching admin data:", err);
  }
}

async function editInquiry(id) {
  const item = loadedInquiries.find((i) => String(i.id) === String(id));
  if (!item) return;

  const { value: formValues } = await Swal.fire({
    title: "Edit Inquiry Details",
    html: `
      <div style="text-align:left; font-size:0.9rem;">
        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Customer Name</label>
        <input id="swal-name" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${item.customer_name || ""}">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Email Address</label>
        <input id="swal-email" type="email" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${item.customer_email || ""}">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Contact Number</label>
        <input id="swal-contact" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${item.customer_contact || ""}">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Facebook Link / Profile</label>
        <input id="swal-facebook" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${item.customer_facebook || ""}">
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Save Changes",
    confirmButtonColor: "#0a4b7c",
    preConfirm: () => ({
      customer_name: document.getElementById("swal-name").value,
      customer_email: document.getElementById("swal-email").value,
      customer_contact: document.getElementById("swal-contact").value,
      customer_facebook: document.getElementById("swal-facebook").value || null,
    }),
  });

  if (formValues) {
    try {
      const { data, error } = await supabase
        .from("inquiries")
        .update(formValues)
        .eq("id", id)
        .select();

      if (error) throw error;

      Swal.fire({
        icon: "success",
        title: "Updated!",
        timer: 1500,
        showConfirmButton: false,
      });
      await loadInquiriesAndCustomers();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: err.message,
        confirmButtonColor: "#0a4b7c",
      });
    }
  }
}

async function deleteInquiry(id) {
  const result = await Swal.fire({
    title: "Delete Inquiry?",
    text: "This action cannot be undone.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    confirmButtonText: "Yes, Delete It",
  });

  if (result.isConfirmed) {
    try {
      const { error } = await supabase.from("inquiries").delete().eq("id", id);
      if (error) throw error;

      Swal.fire({
        icon: "success",
        title: "Deleted!",
        timer: 1500,
        showConfirmButton: false,
      });
      await loadInquiriesAndCustomers();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Delete Failed",
        text: err.message,
        confirmButtonColor: "#0a4b7c",
      });
    }
  }
}

/* ==========================================
   PRODUCTS CRUD LOGIC
========================================== */
async function loadProducts() {
  try {
    const { data: products, error } = await supabase
      .from("products")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;
    loadedProducts = products || [];

    const productsTable = document.getElementById("productsTableBody");

    if (!loadedProducts || loadedProducts.length === 0) {
      productsTable.innerHTML = `<tr><td colspan="5" style="text-align:center;">No products found. Click "Add Product" to create one.</td></tr>`;
      return;
    }

    productsTable.innerHTML = loadedProducts
      .map(
        (prod) => `
        <tr>
          <td><img src="${prod.image_url}" alt="${prod.title}" style="width:50px; height:50px; object-fit:cover; border-radius:8px;"></td>
          <td><strong>${prod.title}</strong></td>
          <td>${prod.price}</td>
          <td style="max-width:300px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${prod.description}</td>
          <td>
            <button onclick="editProduct(${prod.id})" style="background:var(--primary-light); color:#fff; border:none; padding:0.4rem 0.8rem; border-radius:6px; cursor:pointer; margin-right:0.3rem;" title="Edit Product">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button onclick="deleteProduct(${prod.id})" style="background:#ef4444; color:#fff; border:none; padding:0.4rem 0.8rem; border-radius:6px; cursor:pointer;" title="Delete Product">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>`,
      )
      .join("");
  } catch (err) {
    console.error("Error loading products:", err);
  }
}

// Helper function to handle image file upload to Supabase Storage
async function uploadImageToSupabase(fileInput) {
  if (!fileInput.files || fileInput.files.length === 0) {
    return null; // No file selected
  }

  const file = fileInput.files[0];
  const fileExt = file.name.split(".").pop();
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
  const filePath = `products/${fileName}`;

  // Upload file to 'product-images' bucket
  const { data, error } = await supabase.storage
    .from("product-images")
    .upload(filePath, file);

  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }

  // Get public URL of the uploaded image
  const { data: publicUrlData } = supabase.storage
    .from("product-images")
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

// Add New Product with Image Upload
async function addProduct() {
  const { value: formValues } = await Swal.fire({
    title: "Add New Product",
    html: `
      <div style="text-align:left; font-size:0.9rem;">
        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Product Title *</label>
        <input id="swal-p-title" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" placeholder="e.g. Victory Alkaline Bottle">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Price *</label>
        <input id="swal-p-price" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" placeholder="e.g. ₱50.00">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Upload Product Image *</label>
        <input id="swal-p-file" type="file" accept="image/*" class="swal2-file" style="width:100%; margin:0 0 1rem 0;">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Description *</label>
        <textarea id="swal-p-desc" class="swal2-textarea" style="width:100%; margin:0 0 1rem 0; height:80px;" placeholder="Product description..."></textarea>
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Upload & Create",
    confirmButtonColor: "#0a4b7c",
    focusConfirm: false,
    preConfirm: async () => {
      const title = document.getElementById("swal-p-title").value.trim();
      const price = document.getElementById("swal-p-price").value.trim();
      const fileInput = document.getElementById("swal-p-file");
      const description = document.getElementById("swal-p-desc").value.trim();

      if (!title || !price || !description) {
        Swal.showValidationMessage("Please fill in all text fields.");
        return false;
      }

      if (!fileInput.files.length) {
        Swal.showValidationMessage("Please select an image file to upload.");
        return false;
      }

      try {
        Swal.showLoading();
        const imageUrl = await uploadImageToSupabase(fileInput);

        return {
          title,
          price,
          description,
          image_url: imageUrl,
        };
      } catch (err) {
        Swal.showValidationMessage(err.message);
        return false;
      }
    },
  });

  if (formValues) {
    try {
      const { error } = await supabase.from("products").insert([formValues]);
      if (error) throw error;

      Swal.fire({
        icon: "success",
        title: "Product Created!",
        timer: 1500,
        showConfirmButton: false,
      });
      await loadProducts();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Creation Failed",
        text: err.message,
        confirmButtonColor: "#0a4b7c",
      });
    }
  }
}

// Edit Existing Product with Optional Image Replacement
async function editProduct(id) {
  const prod = loadedProducts.find((p) => String(p.id) === String(id));
  if (!prod) return;

  const { value: formValues } = await Swal.fire({
    title: "Edit Product",
    html: `
      <div style="text-align:left; font-size:0.9rem;">
        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Product Title</label>
        <input id="swal-p-title" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${prod.title}">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Price</label>
        <input id="swal-p-price" class="swal2-input" style="width:100%; margin:0 0 1rem 0;" value="${prod.price}">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Current Image Preview</label>
        <div style="margin-bottom:0.8rem;">
          <img src="${prod.image_url}" style="width:60px; height:60px; object-fit:cover; border-radius:8px;">
        </div>

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Replace Image (Optional)</label>
        <input id="swal-p-file" type="file" accept="image/*" class="swal2-file" style="width:100%; margin:0 0 1rem 0;">

        <label style="display:block; margin-bottom:0.2rem; font-weight:600;">Description</label>
        <textarea id="swal-p-desc" class="swal2-textarea" style="width:100%; margin:0 0 1rem 0; height:80px;">${prod.description}</textarea>
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Save Changes",
    confirmButtonColor: "#0a4b7c",
    focusConfirm: false,
    preConfirm: async () => {
      const title = document.getElementById("swal-p-title").value.trim();
      const price = document.getElementById("swal-p-price").value.trim();
      const fileInput = document.getElementById("swal-p-file");
      const description = document.getElementById("swal-p-desc").value.trim();

      let imageUrl = prod.image_url; // Keep current image URL by default

      // If user selected a new file, upload it
      if (fileInput.files.length > 0) {
        try {
          Swal.showLoading();
          imageUrl = await uploadImageToSupabase(fileInput);
        } catch (err) {
          Swal.showValidationMessage(err.message);
          return false;
        }
      }

      return {
        title,
        price,
        description,
        image_url: imageUrl,
      };
    },
  });

  if (formValues) {
    try {
      const { error } = await supabase
        .from("products")
        .update(formValues)
        .eq("id", id);
      if (error) throw error;

      Swal.fire({
        icon: "success",
        title: "Product Updated!",
        timer: 1500,
        showConfirmButton: false,
      });
      await loadProducts();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: err.message,
        confirmButtonColor: "#0a4b7c",
      });
    }
  }
}

async function deleteProduct(id) {
  const result = await Swal.fire({
    title: "Delete Product?",
    text: "This product will be permanently removed from your database.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    confirmButtonText: "Yes, Delete It",
  });

  if (result.isConfirmed) {
    try {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;

      Swal.fire({
        icon: "success",
        title: "Deleted!",
        timer: 1500,
        showConfirmButton: false,
      });
      await loadProducts();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Delete Failed",
        text: err.message,
        confirmButtonColor: "#0a4b7c",
      });
    }
  }
}
// Switch Dashboard Tabs
function switchTab(tabName) {
  document
    .querySelectorAll(".tab-btn")
    .forEach((btn) => btn.classList.remove("active"));
  document
    .querySelectorAll(".tab-content")
    .forEach((content) => content.classList.remove("active"));

  const activeTabBtn = window.event ? window.event.currentTarget : null;
  if (activeTabBtn) activeTabBtn.classList.add("active");

  if (tabName === "inquiries") {
    document.getElementById("inquiriesTab").classList.add("active");
  } else if (tabName === "customers") {
    document.getElementById("customersTab").classList.add("active");
  } else if (tabName === "products") {
    document.getElementById("productsTab").classList.add("active");
  }
}
